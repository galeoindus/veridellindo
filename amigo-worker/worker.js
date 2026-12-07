const DEFAULT_WORKERS_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const VISION_WORKERS_MODEL = "@cf/meta/llama-4-scout-17b-16e-instruct";
const DEFAULT_OPENROUTER_MODEL = "openrouter/free";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";
const MAX_REQUEST_CHARS = 16 * 1024 * 1024;
const MAX_MESSAGES = 40;

/* A request with no `Origin` used to be allowed outright, which made the
 * allow-list meaningless: `curl` sends no Origin, so any script on the internet
 * could spend this Worker's Workers AI quota and its SERPAPI key. A browser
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

/* The three routes below cost money — Workers AI, OpenRouter, SerpAPI — and had
 * no limit at all. This is the same guard `functions/api/image.js` uses: a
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
  const roles = new Set(["system", "user", "assistant", "tool"]);
  return messages.map((message) => {
    if (!message || !roles.has(message.role)) throw badRequest("Invalid message role");
    const content = message.content;
    if (typeof content === "string") return { role: message.role, content: content.slice(0, 60000) };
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
      return { role: message.role, content: parts };
    }
    throw new Error("Each message must include text or supported content parts");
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
  const allowedModels = new Set([
    DEFAULT_WORKERS_MODEL,
    VISION_WORKERS_MODEL,
    "@cf/google/gemma-4-26b-a4b-it"
  ]);
  let model = allowedModels.has(requestedModel) ? requestedModel : DEFAULT_WORKERS_MODEL;
  if (imageInput) model = VISION_WORKERS_MODEL;
  const result = await env.AI.run(model, {
    messages,
    max_tokens: maxTokens,
    temperature,
    stream: false
  });
  const text = extractWorkersText(result);
  if (!text.trim()) throw new Error("Workers AI returned an empty response");
  return { text, model };
}

async function runOpenRouter(env, messages, requestedModel, maxTokens, temperature, request) {
  const apiKey = env.OPENROUTER_API_KEY || env.OPENROUTER_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY secret is not configured on this Worker");
  // Free ids come and go on OpenRouter. The router id is the durable choice,
  // and these are the explicit fallbacks tried in order if it is rejected.
  const FREE_FALLBACKS = [
    DEFAULT_OPENROUTER_MODEL,
    "meta-llama/llama-3.3-70b-instruct:free",
    "deepseek/deepseek-chat-v3-0324:free",
    "qwen/qwen-2.5-72b-instruct:free"
  ];
  const knownModels = new Set(FREE_FALLBACKS);
  // The free router automatically picks a model with vision when the prompt contains images.
  const selected = hasImages(messages) ? DEFAULT_OPENROUTER_MODEL : requestedModel;
  const model = knownModels.has(selected) ? selected : (env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL);
  const headers = {
    "Authorization": `Bearer ${apiKey}`,
    "Content-Type": "application/json"
  };
  // OpenRouter reads HTTP-Referer and X-Title for attribution and rate-limit
  // tiering. A browser sends Origin, but a same-origin fetch or curl sends
  // neither, so fall back to the configured site origin rather than omitting
  // the header entirely.
  const origin = request.headers.get("Origin");
  const referer = (origin && /^https?:\/\//i.test(origin)) ? origin : String(env.SITE_ORIGIN || "").trim();
  if (/^https?:\/\//i.test(referer)) headers["HTTP-Referer"] = referer;
  headers["X-Title"] = "Amigo AI";
  const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers,
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature, stream: false }),
    signal: AbortSignal.timeout ? AbortSignal.timeout(85000) : undefined
  });
  const raw = await upstream.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch (_) { data = {}; }
  if (!upstream.ok) {
    /* The provider's own body names the model, the route and the account
     * state. It goes to the log, and the caller gets the status only. */
    console.error("openrouter", upstream.status, String(raw).slice(0, 500));
    throw new Error(`OpenRouter error ${upstream.status}`);
  }
  const choice = data.choices && data.choices[0];
  const text = choice && choice.message && (choice.message.content || choice.message.reasoning);
  if (!text || !String(text).trim()) throw new Error("OpenRouter returned an empty response");
  return { text: String(text), model: data.model || model };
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
    const provider = ["auto", "workers-ai", "openrouter"].includes(body.provider) ? body.provider : "auto";
    const requestedModel = String(body.model || DEFAULT_WORKERS_MODEL).slice(0, 140);
    const imageInput = hasImages(messages);

    if (provider === "openrouter") {
      const result = await runOpenRouter(env, messages, requestedModel, maxTokens, temperature, request);
      return json({ choices: [{ message: { role: "assistant", content: result.text } }], provider: "openrouter", model: result.model }, 200, request, env);
    }

    if (provider === "workers-ai") {
      const result = await runWorkersAI(env, messages, requestedModel, maxTokens, temperature);
      return json({ choices: [{ message: { role: "assistant", content: result.text } }], provider: "workers-ai", model: result.model }, 200, request, env);
    }

    try {
      const result = await runWorkersAI(env, messages, requestedModel, maxTokens, temperature);
      return json({ choices: [{ message: { role: "assistant", content: result.text } }], provider: "workers-ai", model: result.model }, 200, request, env);
    } catch (workersError) {
      if (!(env.OPENROUTER_API_KEY || env.OPENROUTER_KEY)) throw workersError;
      const fallbackModel = imageInput ? DEFAULT_OPENROUTER_MODEL : (env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL);
      const result = await runOpenRouter(env, messages, fallbackModel, maxTokens, temperature, request);
      return json({
        choices: [{ message: { role: "assistant", content: result.text } }],
        provider: "openrouter",
        model: result.model,
        fallbackReason: "Workers AI was unavailable"
      }, 200, request, env);
    }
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
    const result = await env.AI.run(IMAGE_MODEL, { prompt, steps: 4 });
    if (!result || !result.image) throw new Error("Image model returned no image data");
    return json({ dataURI: `data:image/jpeg;charset=utf-8;base64,${result.image}`, model: IMAGE_MODEL, provider: "workers-ai" }, 200, request, env);
  } catch (error) {
    return json({ error: error && error.message ? error.message : "Image generation failed" }, 502, request, env);
  }
}

async function handleSearch(url, request, env) {
  const apiKey = env.SERPAPI_KEY;
  if (!apiKey) return json({ results: [], configured: false }, 200, request, env);
  const q = String(url.searchParams.get("q") || "").trim().slice(0, 220);
  if (!q) return json({ results: [] }, 200, request, env);
  try {
    const endpoint = new URL("https://serpapi.com/search.json");
    endpoint.searchParams.set("engine", "google");
    endpoint.searchParams.set("num", "6");
    endpoint.searchParams.set("q", q);
    endpoint.searchParams.set("api_key", apiKey);
    const response = await fetch(endpoint.toString(), { signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined });
    const data = await response.json();
    if (!response.ok || data.error) throw new Error(data.error || `SerpApi error ${response.status}`);
    const results = (data.organic_results || []).slice(0, 6).map(item => ({
      title: item.title || "Search result",
      text: (item.snippet || "") + (item.displayed_link ? ` · ${item.displayed_link}` : ""),
      url: item.link
    })).filter(item => item.url);
    return json({ results, configured: true }, 200, request, env);
  } catch (error) {
    return json({ error: error && error.message ? error.message : "Search failed", results: [] }, 502, request, env);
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

    // Everything that spends a provider's quota goes through the guard first.
    const metered = (isPost && (url.pathname === "/v1/chat/completions" || url.pathname === "/v1/images/generations"))
      || (request.method === "GET" && url.pathname === "/api/search");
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
        openRouterConfigured: !!(env.OPENROUTER_API_KEY || env.OPENROUTER_KEY),
        imageGeneration: !!env.AI,
        serpApiConfigured: !!env.SERPAPI_KEY,
        defaultModel: DEFAULT_WORKERS_MODEL,
        visionModel: VISION_WORKERS_MODEL
      }, 200, request, env);
    }
    if (request.method === "POST" && url.pathname === "/v1/chat/completions") return handleChat(request, env);
    if (request.method === "POST" && url.pathname === "/v1/images/generations") return handleImage(request, env);
    if (request.method === "GET" && url.pathname === "/api/search") return handleSearch(url, request, env);
    return json({ error: "Not found" }, 404, request, env);
  }
};
