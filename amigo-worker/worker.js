const DEFAULT_WORKERS_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const VISION_WORKERS_MODEL = "@cf/meta/llama-4-scout-17b-16e-instruct";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";
const MAX_REQUEST_CHARS = 16 * 1024 * 1024;
const MAX_MESSAGES = 40;
/* One deadline per kind of call, the same numbers functions/api/chat.js and
 * functions/api/image.js use. */
const CHAT_TIMEOUT_MS = 60_000;
const IMAGE_TIMEOUT_MS = 45_000;

/* A request with no `Origin` used to be allowed outright, which made the
 * allow-list meaningless: `curl` sends no Origin, so any script on the internet
 * could spend this Worker's Workers AI quota. A browser
 * always sends Origin on a cross-origin POST (and on a same-origin one), so a
 * POST without one is not the app. GETs keep working without it, because a
 * uptime monitor has no Origin either. */
function configuredOrigins(env) {
  return String(env.ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean);
}

function allowedOrigin(origin, env, { requireOrigin = false } = {}) {
  const configured = configuredOrigins(env);
  /* An unset or empty ALLOWED_ORIGINS used to mean "allow everyone", so a
   * deployment that forgot the variable silently re-opened the quota relay this
   * check exists to close. It now refuses, and says why. `*` stays available for
   * an operator who really wants it. */
  if (!configured.length) return false;
  if (configured.includes("*")) return true;
  if (!origin) return !requireOrigin;
  return configured.includes(origin);
}

/* The two routes below cost money — Workers AI chat and image generation —
 * and are rate-limited. This is the same guard `functions/api/image.js` uses: a
 * per-caller minute window, a minimum gap between calls, and a daily cap. The
 * counters live in one isolate, so they are a fast guard and not a global
 * quota; put a Cloudflare WAF rate limit in front of the Worker for that. */
const PER_MINUTE = 12;
const MIN_GAP_MS = 1200;
const DAILY_LIMIT = 400;
const MAX_CALLERS = 5000;
const callerHits = new Map();
let day = { key: "", count: 0 };

function callerId(request) {
  return request.headers.get("cf-connecting-ip")
    || (request.headers.get("x-forwarded-for") || "").split(",")[0].trim()
    || "unknown";
}

function throttle(request) {
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  if (day.key !== today) day = { key: today, count: 0 };
  if (day.count >= DAILY_LIMIT) {
    /* The counter resets at UTC midnight, so say "until then" rather than an
     * hour a client would retry after twelve times. */
    const untilMidnight = Math.max(60, Math.ceil((Date.parse(`${today}T24:00:00Z`) - now) / 1000));
    return { ok: false, retryAfter: untilMidnight, reason: "The daily allowance for this Worker is used up." };
  }
  const key = callerId(request);
  const entry = callerHits.get(key) || { minute: [], last: 0 };
  entry.minute = entry.minute.filter((at) => now - at < 60_000);
  if (entry.minute.length >= PER_MINUTE) return { ok: false, retryAfter: 60, reason: "That is a lot of requests in a minute." };
  if (entry.last && now - entry.last < MIN_GAP_MS) return { ok: false, retryAfter: 2, reason: "One request at a time — give it a second." };
  entry.last = now;
  entry.minute.push(now);

  /* Do not clear every caller's history when this isolate sees many IPs. First
   * discard entries that are fully outside the one-minute window; if the map
   * is still full, evict only the least-recently-used caller to stay bounded. */
  if (!callerHits.has(key) && callerHits.size >= MAX_CALLERS) {
    for (const [caller, record] of callerHits){
      if (!record || !record.last || now - record.last >= 60_000) callerHits.delete(caller);
    }
    if (callerHits.size >= MAX_CALLERS){
      let oldestKey = null;
      let oldestAt = Infinity;
      for (const [caller, record] of callerHits){
        const last = Number(record && record.last) || 0;
        if (last < oldestAt){ oldestAt = last; oldestKey = caller; }
      }
      if (oldestKey !== null) callerHits.delete(oldestKey);
    }
  }
  callerHits.set(key, entry);
  day.count += 1;
  return { ok: true };
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin");
  const configured = configuredOrigins(env);
  /* Echo an origin only when it is allowed. This used to echo the caller's own
   * Origin whether or not it was on the list, so a refused origin could read the
   * 403 body and its preflight got a 204 that looked like a yes. */
  const permitted = configured.includes("*") || (!!origin && configured.includes(origin));
  /* `null` is itself a grantable origin (a sandboxed frame, a file:// page), so
   * answering a refused caller with it was not a refusal. Omit the header. */
  const allowOrigin = !origin ? "*" : (permitted ? origin : null);
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "Cache-Control": "no-store"
  };
}

/* Read a request body with a byte ceiling, rejecting before the whole payload
 * is in memory. The handlers used to call request.text() first and compare the
 * string length afterwards: a caller could push a body up to the Workers limit
 * into memory before anything looked at it, and string length counts UTF-16
 * units, so the effective cap was about double for non-ASCII input. */
async function readTextLimited(request, maxBytes) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared && declared > maxBytes) return { tooLarge: true };
  if (!request.body) return { text: "" };
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel(); return { tooLarge: true }; }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return { text: new TextDecoder().decode(bytes) };
}

/* Reject if `promise` has not settled in `ms`.
 *
 * Every outbound model call needs a deadline. These had none, so a stalled
 * model held the request open until the platform killed it — after the caller's
 * rate-limit slot had already been spent and with no reply to show for it. Same
 * pattern as functions/api/image.js. */
function withDeadline(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error(`${label} timed out`), { status: 504 })), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function json(data, status, request, env) {
  /* A null value would be stringified into the header as the word "null", so
   * the entries are filtered: an omitted header is the refusal. */
  const cors = {};
  for (const [key, value] of Object.entries(corsHeaders(request, env))) {
    if (value != null) cors[key] = value;
  }
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8" }
  });
}

function hasImages(messages) {
  return messages.some(message => Array.isArray(message.content) && message.content.some(part =>
    part && part.type === "image_url" && part.image_url && typeof part.image_url.url === "string"
  ));
}

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > MAX_MESSAGES) {
    throw badRequest(`messages must contain between 1 and ${MAX_MESSAGES} items`);
  }
  /* No "tool" role. The Workers AI chat templates have no tool slot, so a turn
   * sent with it came back from the model as a 502 the caller could not act on.
   * A tool result is still useful context, so it is carried as a user turn
   * rather than rejected: the caller keeps its conversation and the template
   * stays one the model accepts. */
  const roles = new Set(["system", "user", "assistant", "tool"]);
  const roleFor = (role) => (role === "tool" ? "user" : role);
  return messages.map((message) => {
    if (!message || !roles.has(message.role)) throw badRequest("Invalid message role");
    const role = roleFor(message.role);
    const content = message.content;
    if (typeof content === "string") return { role, content: content.slice(0, 60000) };
    if (Array.isArray(content)) {
      const parts = content.slice(0, 12).map(part => {
        if (!part || typeof part !== "object") return { type: "text", text: "" };
        if (part.type === "image_url" && part.image_url && typeof part.image_url.url === "string") {
          const url = part.image_url.url;
          if (!url.startsWith("data:image/")) throw badRequest("Only embedded image data is accepted for vision input");
          if (url.length > 10 * 1024 * 1024) throw badRequest("Image attachment is too large");
          return { type: "image_url", image_url: { url } };
        }
        if (part.type === "text") return { type: "text", text: String(part.text || "").slice(0, 60000) };
        return { type: "text", text: "" };
      });
      return { role, content: parts };
    }
    throw badRequest("Each message must include text or supported content parts");
  });
}

function extractWorkersText(result) {
  if (typeof result === "string") return result;
  if (!result || typeof result !== "object") return "";
  if (typeof result.response === "string") return result.response;
  if (typeof result.output_text === "string") return result.output_text;
  const choice = result.choices && result.choices[0];
  if (choice && choice.message && typeof choice.message.content === "string") return choice.message.content;
  if (result.result && typeof result.result.response === "string") return result.result.response;
  return "";
}

async function runWorkersAI(env, messages, requestedModel, maxTokens, temperature) {
  if (!env.AI || typeof env.AI.run !== "function") throw new Error("Workers AI binding (AI) is not configured");
  const imageInput = hasImages(messages);
  /* DEFAULT_WORKERS_MODEL is @cf/google/gemma-4-26b-a4b-it, which was also
   * listed here in full: a set made the duplicate harmless, but a list that
   * names the default twice is how one of the two spellings drifts. */
  const allowedModels = new Set([
    DEFAULT_WORKERS_MODEL,
    VISION_WORKERS_MODEL
  ]);
  let model = allowedModels.has(requestedModel) ? requestedModel : DEFAULT_WORKERS_MODEL;
  if (imageInput) model = VISION_WORKERS_MODEL;
  const result = await withDeadline(env.AI.run(model, {
    messages,
    max_tokens: maxTokens,
    temperature,
    stream: false
  }), CHAT_TIMEOUT_MS, "chat model");
  const text = extractWorkersText(result);
  if (!text.trim()) throw new Error("Workers AI returned an empty response");
  return { text, model };
}

async function handleChat(request, env) {
  const limited = await readTextLimited(request, MAX_REQUEST_CHARS);
  if (limited.tooLarge) return json({ error: "Request is too large. Reduce the attached file or image size." }, 413, request, env);
  const raw = limited.text;
  let body;
  try { body = JSON.parse(raw || "{}"); } catch (_) { return json({ error: "Invalid JSON request" }, 400, request, env); }

  try {
    const messages = validateMessages(body.messages);
    const maxTokens = Math.max(128, Math.min(Number(body.max_tokens) || 2048, 8192));
    /* `|| 0.4` turned an explicit `temperature: 0` into 0.4, so a caller asking
     * for a deterministic reply silently got a sampled one. */
    const requestedTemperature = Number(body.temperature);
    const temperature = Math.max(0, Math.min(Number.isFinite(requestedTemperature) ? requestedTemperature : 0.4, 1.5));
    const requestedModel = String(body.model || DEFAULT_WORKERS_MODEL).slice(0, 140);

    /* One provider. An earlier version could hand the turn to a second
     * provider when Workers AI failed; that path is gone, along with its key,
     * so a failure is reported as a failure instead of being papered over. */
    const result = await runWorkersAI(env, messages, requestedModel, maxTokens, temperature);
    return json({ choices: [{ message: { role: "assistant", content: result.text } }], provider: "workers-ai", model: result.model }, 200, request, env);
  } catch (error) {
    /* A malformed request is the caller's to fix, not a gateway failure: the
     * Pages function answers 400 for the same input, and a client cannot tell
     * "fix your request" from "retry later" when both arrive as 502. */
    const status = error && error.status === 400 ? 400 : 502;
    /* A 400 is the caller's own request and its text is useful to them. A 502
     * is ours: the message would carry upstream internals. */
    const message = status === 400 && error && error.message ? error.message : "AI request failed";
    if (status !== 400) console.error("chat failed", error && error.message);
    return json({ error: message }, status, request, env);
  }
}

async function handleImage(request, env) {
  if (!env.AI || typeof env.AI.run !== "function") return json({ error: "Workers AI binding (AI) is not configured" }, 503, request, env);
  const limited = await readTextLimited(request, 12000);
  if (limited.tooLarge) return json({ error: "Image prompt is too long" }, 413, request, env);
  const raw = limited.text;
  let body;
  try { body = JSON.parse(raw || "{}"); } catch (_) { return json({ error: "Invalid JSON request" }, 400, request, env); }
  const prompt = String(body.prompt || "").trim().slice(0, 1800);
  if (!prompt) return json({ error: "Please provide an image prompt" }, 400, request, env);
  try {
    const result = await withDeadline(env.AI.run(IMAGE_MODEL, { prompt, steps: 4 }), IMAGE_TIMEOUT_MS, "image model");
    if (!result || !result.image) throw new Error("Image model returned no image data");
    /* flux-1-schnell returns png, and a charset on an image is meaningless: the
     * old header called the bytes utf-8 text and labelled them jpeg, so a saved
     * file opened as a corrupt picture. This matches functions/api/image.js,
     * which labels the same model's output image/png. A model that already
     * returns a data URI is normalised to plain base64, without a charset. */
    const raw = String(result.image).trim();
    const dataURI = raw.startsWith("data:image/")
      ? raw.replace(/^data:image\/([a-z0-9.+-]+);[^,]*,/i, (_, type) => `data:image/${type};base64,`)
      : `data:image/png;base64,${raw}`;
    return json({ dataURI, model: IMAGE_MODEL, provider: "workers-ai" }, 200, request, env);
  } catch (error) {
    console.error("image generation failed", error);
    return json({ error: "Image generation failed" }, 502, request, env);
  }
}


export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isPost = request.method === "POST";
    if (!allowedOrigin(request.headers.get("Origin"), env, { requireOrigin: isPost })) {
      const unset = !configuredOrigins(env).length;
      return json({
        error: unset
          ? "This Worker has no ALLOWED_ORIGINS configured, so it refuses every caller. Set it to the app domain (or * to allow all)."
          : "Origin is not allowed. Add this app domain to ALLOWED_ORIGINS."
      }, 403, request, env);
    }
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request, env) });

    /* The Pages functions answer 415 for a body that is not declared as JSON;
     * this Worker read whatever arrived and answered 400 later, so a caller
     * could not tell a wrong content-type from malformed JSON. Checked before
     * the allowance is spent, as image.js does. */
    const jsonRoute = url.pathname === "/v1/chat/completions" || url.pathname === "/v1/images/generations";
    if (isPost && jsonRoute) {
      const type = String(request.headers.get("content-type") || "").toLowerCase();
      if (!type.includes("application/json")) return json({ error: "unsupported_media_type" }, 415, request, env);
    }

    // Everything that spends a provider's quota goes through the guard first.
    const metered = isPost && jsonRoute;
    if (metered) {
      const verdict = throttle(request);
      if (!verdict.ok) {
        const limited = json({ error: verdict.reason }, 429, request, env);
        limited.headers.set("Retry-After", String(verdict.retryAfter));
        return limited;
      }
    }

    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
      return json({
        ok: true,
        app: "Amigo AI",
        workersAI: !!env.AI,
        imageGeneration: !!env.AI,
        externalSearchProviders: false,
        defaultModel: DEFAULT_WORKERS_MODEL,
        visionModel: VISION_WORKERS_MODEL
      }, 200, request, env);
    }
    if (request.method === "POST" && url.pathname === "/v1/chat/completions") return handleChat(request, env);
    if (request.method === "POST" && url.pathname === "/v1/images/generations") return handleImage(request, env);
    if (request.method === "GET" && url.pathname === "/api/search") return json({ error: "External search providers are disabled. Use the Wikimedia-only research endpoint on the main site." }, 410, request, env);
    return json({ error: "Not found" }, 404, request, env);
  }
};
