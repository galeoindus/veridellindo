/**
 * Veridellindo — image generation on Workers AI.
 *
 * FLUX.1 schnell uses the `AI` binding this Pages project already has. No
 * provider key is needed, but only the daily included Workers AI allocation
 * is free; usage and plan limits still apply.
 *
 * What it refuses, and why: a request from another origin, a body that is not
 * JSON or is larger than a prompt could need, a prompt that is empty or too
 * long, and more than a few pictures a minute from one caller. The counters are
 * per isolate — a fast guard, not a global limit. Put a Cloudflare WAF rate
 * limit in front of /api/* if this ever gets real traffic.
 */
import { json, clientMessage, sameOrigin, readJsonLimited } from './_http.js';

const MODEL = '@cf/black-forest-labs/flux-1-schnell';
const MAX_PROMPT = 1800;
/* The body cap has to cover a prompt at the limit in the worst UTF-8 case (a
 * 1800-character Devanagari prompt is ~5.4 kB) plus the JSON around it. A flat
 * 4 KiB refused those prompts with 413 while the documented 1800-character
 * limit said they were fine: ~1361 Devanagari characters was the real ceiling. */
const MAX_BODY_BYTES = MAX_PROMPT * 4 + 1024;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
// Base64 expands binary data by roughly 4/3; allow a small data-URI header.
const MAX_IMAGE_BASE64_CHARS = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 128;
const PER_CALLER_MS = 8_000;
const IMAGE_TIMEOUT_MS = 45_000;
const PER_CALLER_MINUTE = 12;
const PER_CALLER_DAILY = 25;
const DEPLOYMENT_DAILY_LIMIT = 200;

const callerHits = new Map();
/* The daily allowance used to be one counter for the whole deployment, so a
 * single caller — or a script — could spend the 200 pictures every reader
 * shares and leave everyone else with a 429 until UTC midnight. It is now
 * counted per caller, with a separate ceiling on the deployment as a whole so
 * a crowd cannot exhaust the Workers AI allocation either. */
const dailyByCaller = new Map();
let day = { key: '', count: 0 };

const clean = (value, max) => String(value || '')
  .replace(/[\u0000-\u001f\u007f]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

const dayKey = () => new Date().toISOString().slice(0, 10);

function callerId(request) {
  return request.headers.get('cf-connecting-ip')
    || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || 'unknown';
}

function throttle(request, perCallerDaily = PER_CALLER_DAILY, minInterval = PER_CALLER_MS) {
  const now = Date.now();
  const key = callerId(request);
  const today = dayKey();
  const untilMidnight = () => Math.max(60, Math.ceil((Date.parse(`${today}T24:00:00Z`) - now) / 1000));
  if (day.key !== today) {
    day = { key: today, count: 0 };
    dailyByCaller.clear();
  }
  const mine = dailyByCaller.get(key) || 0;
  if (mine >= perCallerDaily) {
    // The counter resets at UTC midnight, so the wait is "until then", not an
    // hour: a client honouring Retry-After would have retried all day.
    return json({ error: 'daily_quota_reached', message: 'Your daily image allowance is used up. It resets at midnight UTC.' }, 429, { 'retry-after': String(untilMidnight()) });
  }
  if (day.count >= DEPLOYMENT_DAILY_LIMIT) {
    return json({ error: 'deployment_quota_reached', message: 'The site has used its pictures for today. Try again tomorrow.' }, 429, { 'retry-after': String(untilMidnight()) });
  }
  const entry = callerHits.get(key) || { minute: [], last: 0 };
  entry.minute = entry.minute.filter((at) => now - at < 60_000);
  if (entry.last && now - entry.last < minInterval) {
    callerHits.set(key, entry);
    const wait = Math.ceil((minInterval - (now - entry.last)) / 1000) || 1;
    return json({ error: 'rate_limited', message: 'One picture at a time — give it a few seconds.' }, 429, { 'retry-after': String(wait) });
  }
  if (entry.minute.length >= PER_CALLER_MINUTE) {
    callerHits.set(key, entry);
    // The oldest picture in the minute is the one that has to age out first,
    // so the wait is measured from it rather than a flat minute.
    const wait = Math.max(1, Math.ceil((entry.minute[0] + 60_000 - now) / 1000));
    return json({ error: 'rate_limited', message: 'That is a lot of pictures in a minute.' }, 429, { 'retry-after': String(wait) });
  }
  entry.minute.push(now);
  entry.last = now;
  callerHits.set(key, entry);
  day.count += 1;
  dailyByCaller.set(key, (dailyByCaller.get(key) || 0) + 1);
  if (callerHits.size > 500) {
    for (const [k, v] of callerHits) if (!v.minute.length || now - v.last > 300_000) callerHits.delete(k);
  }
  return null;
}

/** Base64 without Node's Buffer: Pages runs on the Workers runtime. */
function toBase64(bytes) {
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export async function onRequestPost({ request, env = {} }) {
  if (!env?.AI || typeof env.AI.run !== 'function') {
    return json({ error: 'not_configured', message: 'Image generation is not available on this deployment.' }, 501);
  }
  if (!sameOrigin(request)) return json({ error: 'forbidden_origin' }, 403);

  const type = String(request.headers.get('content-type') || '').toLowerCase();
  if (!type.includes('application/json')) return json({ error: 'unsupported_media_type' }, 415);

  const limited = await readJsonLimited(request, MAX_BODY_BYTES);
  if (limited.tooLarge) return json({ error: 'payload_too_large' }, 413);

  let body;
  try {
    body = JSON.parse(limited.text || '{}');
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  if (!body || typeof body.prompt !== 'string') {
    return json({ error: 'invalid_prompt', message: 'Send { "prompt": "…" }.' }, 400);
  }

  const prompt = clean(body.prompt, MAX_PROMPT);
  if (prompt.length < 3) return json({ error: 'invalid_prompt', message: 'Describe the picture you want.' }, 400);

  /* Both limits are deployment settings: IMAGE_DAILY_LIMIT overrides the 25
   * pictures per caller per day, IMAGE_MIN_INTERVAL_MS the gap between them. */
  const blocked = throttle(
    request,
    Number(env.IMAGE_DAILY_LIMIT) > 0 ? Number(env.IMAGE_DAILY_LIMIT) : undefined,
    Number.isFinite(Number(env.IMAGE_MIN_INTERVAL_MS)) ? Number(env.IMAGE_MIN_INTERVAL_MS) : undefined,
  );
  if (blocked) return blocked;

  try {
    /* Every other outbound call in this directory carries a deadline; this one
     * did not, so a slow model held the request to the platform limit after the
     * caller had already spent an allowance slot. */
    let timer;
    const signal = request.signal;
    const result = await Promise.race([
      env.AI.run(MODEL, { prompt, steps: 4 }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(new Error('image model timed out'), { status: 504 })), IMAGE_TIMEOUT_MS);
        /* The caller's own abort: a reader who cancels should not leave the
           picture being generated after they have gone. */
        if (signal) {
          const abort = () => reject(Object.assign(new Error('the client went away'), { name: 'AbortError' }));
          if (signal.aborted) abort();
          else signal.addEventListener('abort', abort, { once: true });
        }
      }),
    ]).finally(() => clearTimeout(timer));
    let image = '';
    if (typeof result === 'string') image = result;
    else if (result?.image) image = result.image;
    else if (result instanceof ArrayBuffer || ArrayBuffer.isView(result)) {
      const bytes = result instanceof ArrayBuffer
        ? new Uint8Array(result)
        : new Uint8Array(result.buffer, result.byteOffset, result.byteLength);
      if (bytes.byteLength > MAX_IMAGE_BYTES) return json({ error: 'image_too_large' }, 502);
      image = toBase64(bytes);
    }
    if (!image) return json({ error: 'no_image', message: 'The model returned no picture.' }, 502);
    if (typeof image !== 'string' || image.length > MAX_IMAGE_BASE64_CHARS) {
      return json({ error: 'image_too_large' }, 502);
    }
    if (!image.startsWith('data:image/')) image = `data:image/png;base64,${image}`;
    if (!/^data:image\/(png|jpeg|webp);base64,/.test(image)) {
      return json({ error: 'not_an_image' }, 502);
    }
    // `image` for this site's own client, `dataURI` for the Amigo interface
    // that was supplied and expects that name.
    return json({ ok: true, image, dataURI: image, model: MODEL, prompt });
  } catch (error) {
    return json({ error: 'image_failed', message: clientMessage(error, 'Image generation failed.') }, 502);
  }
}

export async function onRequest({ request, env = {} }) {
  if (request.method === 'POST') return onRequestPost({ request, env });
  if (request.method === 'GET') {
    return json({ ok: true, configured: Boolean(env?.AI && typeof env.AI.run === 'function'), model: MODEL });
  }
  return json({ error: 'method_not_allowed' }, 405, { allow: 'GET, POST' });
}
