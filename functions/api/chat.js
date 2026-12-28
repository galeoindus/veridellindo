/**
 * Veridellindo — the Amigo chat endpoint, on this site.
 *
 * Why this exists: the chat used to need a separate Cloudflare Worker deployed
 * by hand, with its URL pasted into a settings box. If you had not done that,
 * the page did nothing — which is exactly what "it is not connected" looked
 * like. This Function runs on the same origin as the page and uses the
 * `AI` binding the Pages project already declares, so the chat works the
 * moment the site is deployed, with no Worker to create and no key to paste.
 *
 * Two server-side text providers are supported: OpenRouter (when the Pages
 * Secret OPENROUTER_API_KEY exists) and Cloudflare Workers AI (the AI binding).
 * Auto prefers OpenRouter; explicit Workers AI model selections stay on the
 * Workers binding. No provider credential is ever sent to the browser.
 *
 * Contract: POST { messages, model?, max_tokens?, temperature?, stream? }
 *   → JSON { choices: [{ message: { content } }], provider, model }
 *   → or an SSE stream of { type: "meta" | "delta" | "done" | "error" } frames
 *
 * Nothing about the caller is stored, and no key ever reaches the browser.
 */

import { createLimiter } from './_limit.js';
import { json, clientMessage, sameOrigin, readJsonLimited } from './_http.js';
import { hasOpenRouter, hasWorkersAI, runTextCompletion, textProviderChain, streamOpenRouter, withTimeout, COMPLETION_TIMEOUT_MS, STREAM_TIMEOUT_MS } from './_ai.js';

const WORKERS_MODEL = '@cf/google/gemma-4-26b-a4b-it';
const WORKERS_STRONG = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const WORKERS_VISION = '@cf/meta/llama-4-scout-17b-16e-instruct';

const WORKERS_MODELS = new Set([WORKERS_MODEL, WORKERS_STRONG, WORKERS_VISION]);

const MAX_MESSAGES = 40;
/* This endpoint has a deliberate 8 MiB app-level ceiling. It is lower than
 * Cloudflare's platform request limit and leaves room for JSON/text overhead. */
const MAX_BODY_BYTES = 8 * 1024 * 1024;
const MAX_CHARS = 60_000;
const MAX_IMAGES = 4;
const MAX_IMAGE_CHARS = 5 * 1024 * 1024;

function normaliseMessages(messages) {
  if (!Array.isArray(messages) || !messages.length) throw new Error('messages must be a non-empty array');
  if (messages.length > MAX_MESSAGES) throw new Error(`messages must contain at most ${MAX_MESSAGES} items`);
  const roles = new Set(['system', 'user', 'assistant']);
  let imageCount = 0;
  let imageChars = 0;
  return messages.map((message) => {
    if (!message || !roles.has(message.role)) throw new Error('Each message needs a valid role');
    if (typeof message.content === 'string') {
      return { role: message.role, content: message.content.slice(0, MAX_CHARS) };
    }
    if (Array.isArray(message.content)) {
      const parts = message.content.slice(0, 12).map((part) => {
        if (part && part.type === 'image_url') {
          const url = part.image_url?.url;
          if (typeof url !== 'string' || !/^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+$/i.test(url)) {
            throw new Error('Images must be valid base64 data URLs');
          }
          imageCount += 1;
          imageChars += url.length;
          if (imageCount > MAX_IMAGES) throw new Error(`At most ${MAX_IMAGES} images can be sent in one request`);
          if (imageChars > MAX_IMAGE_CHARS) throw new Error('The images in this request exceed the 5 MiB context budget');
          return { type: 'image_url', image_url: { url } };
        }
        return { type: 'text', text: String(part?.text ?? '').slice(0, MAX_CHARS) };
      });
      return { role: message.role, content: parts };
    }
    throw new Error('Each message needs text content');
  });
}

function hasImage(messages) {
  return messages.some((m) => Array.isArray(m.content)
    && m.content.some((p) => p?.type === 'image_url'));
}

function textOf(result) {
  if (typeof result === 'string') return result;
  if (!result || typeof result !== 'object') return '';
  if (typeof result.response === 'string') return result.response;
  if (typeof result.output_text === 'string') return result.output_text;
  const choice = result.choices?.[0];
  if (choice?.message && typeof choice.message.content === 'string') return choice.message.content;
  return '';
}

/* ── Workers AI ─────────────────────────────────────────────────────────── */

/** The model this request will actually run on: the client's choice when it
 *  is one of the three the site offers, the default otherwise. A vision
 *  request always takes the vision model, whatever was asked for. */
export function pickModel(model, messages) {
  if (hasImage(messages)) return WORKERS_VISION;
  return WORKERS_MODELS.has(model) ? model : WORKERS_MODEL;
}

async function runWorkersAI(env, messages, model, maxTokens, temperature, signal) {
  if (!env?.AI || typeof env.AI.run !== 'function') {
    throw Object.assign(new Error('Workers AI is not bound to this deployment'), { expose: true });
  }
  const chosen = pickModel(model, messages);
  const result = await withTimeout(
    env.AI.run(chosen, {
      messages,
      max_tokens: maxTokens,
      temperature,
      stream: false,
    }),
    COMPLETION_TIMEOUT_MS,
    'Workers AI call',
    signal,
  );
  const text = textOf(result);
  if (!String(text).trim()) throw new Error('Workers AI returned an empty answer');
  return { text: String(text), provider: 'workers-ai', model: chosen };
}

async function streamWorkersAI(env, messages, model, maxTokens, temperature, send, signal) {
  if (!env?.AI || typeof env.AI.run !== 'function') {
    throw Object.assign(new Error('Workers AI is not bound to this deployment'), { expose: true });
  }
  const chosen = pickModel(model, messages);
  const stream = await withTimeout(
    env.AI.run(chosen, {
      messages,
      max_tokens: maxTokens,
      temperature,
      stream: true,
    }),
    STREAM_TIMEOUT_MS,
    'Workers AI stream',
    signal,
  );
  let full = '';
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  /* withTimeout above only bounded the call that returns the stream. The reads
   * after it had no deadline at all: a Workers AI stream that stalled
   * mid-answer held the Function and the reader's SSE connection open until
   * the platform killed it. Each read now gets what is left of the same
   * STREAM_TIMEOUT_MS budget the OpenRouter stream is aborted on. */
  const deadline = Date.now() + STREAM_TIMEOUT_MS;
  const drain = (block, final) => {
    for (const line of block.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const event = JSON.parse(payload);
        const piece = event.response ?? event.delta ?? '';
        if (piece) {
          full += piece;
          send({ type: 'delta', text: piece });
        }
      } catch {
        /* A partial frame on a normal read is completed by the next one; a
         * malformed tail at the end is ignored rather than fatal. */
        if (final) continue;
      }
    }
  };
  while (true) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      try { await reader.cancel(); } catch { /* the stream is already gone */ }
      throw Object.assign(new Error('Workers AI stream timed out'), { status: 504 });
    }
    const { done, value } = await withTimeout(reader.read(), remaining, 'Workers AI stream', signal);
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    drain(lines.join('\n'), false);
  }
  // The stream can close without a trailing newline, which left a complete
  // final frame sitting in the buffer and turned a good answer into "empty".
  buffer += decoder.decode();
  drain(buffer, true);
  if (!full.trim()) throw new Error('Workers AI streamed an empty answer');
  return { text: full, provider: 'workers-ai', model: chosen };
}

/* ── a caller rate limit ───────────────────────────────────────────────────
 * The same-origin check stops ordinary cross-site browser requests, but a
 * script outside a browser can omit the Origin header entirely. These counters
 * are per isolate — a fast local guard, not a global quota. A Cloudflare WAF
 * rate limit in front of /api/* is still required for real traffic.
 *
 * The counter itself lives in ./_limit.js so /api/chat and /api/research
 * cannot drift away from it.
 */
const CHAT_WINDOW_MS = 60_000;
const CHAT_PER_MINUTE = 12;
const overLimit = createLimiter({ windowMs: CHAT_WINDOW_MS, limit: CHAT_PER_MINUTE });

/* ── the handler ────────────────────────────────────────────────────────── */

export async function onRequestPost({ request, env = {} }) {
  if (!sameOrigin(request)) return json({ error: 'forbidden_origin' }, 403);
  if (overLimit(request)) {
    return json({ error: 'rate_limited', message: 'Too many messages in a minute. Give it a moment.' },
      429, { 'retry-after': String(overLimit.retryAfter(request)) });
  }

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

  let messages;
  try {
    messages = normaliseMessages(body.messages);
  } catch (error) {
    return json({ error: 'invalid_messages', message: error.message }, 400);
  }

  // A 1024 default truncated long answers mid-sentence. The ceiling is what
  // the models can actually emit, not an arbitrary small number.
  const maxTokens = Math.max(256, Math.min(Number(body.max_tokens) || 2048, 8192));
  // Number(undefined) is NaN, and NaN is not nullish, so `?? 0.6` never fired and
  // the model received NaN. Validate after conversion, then clamp.
  const rawTemperature = Number(body.temperature);
  const temperature = Number.isFinite(rawTemperature)
    ? Math.max(0, Math.min(rawTemperature, 1.5))
    : 0.6;
  const model = String(body.model || '').slice(0, 120);
  const wantsStream = Boolean(body.stream);
  const provider = String(body.provider || 'auto').slice(0, 24);
  if (!['auto', 'workers-ai', 'openrouter'].includes(provider)) return json({ error: 'invalid_provider' }, 400);

  /* The picker in the UI sends a model. It used to be ignored: a model the
   * server did not recognise was quietly replaced by the default, so the label
   * could show one thing and the answer come from another. It is honoured
   * against a server-owned allowlist now — and only that allowlist. */
  let deltaSent = false;

  /* Auto is OpenRouter first and Workers AI after it: when OpenRouter fails
   * the binding answers the turn instead of the reader getting an error.
   * An explicit choice is tried alone. A stream that already sent text to the
   * reader cannot be restarted on the other provider, so a failure after the
   * first delta is reported as an error. */
  const runOnce = async (send) => {
    /* The caller's own abort signal: a reader who stops the request should
     * stop the outbound model call too, not leave it running to its timeout. */
    const signal = request.signal;
    const chain = textProviderChain(env, provider);
    let lastError;
    for (let i = 0; i < chain.length; i += 1) {
      const candidate = chain[i];
      try {
        const result = wantsStream && send
          ? (candidate === 'openrouter'
            ? await streamOpenRouter(env, messages, { maxTokens, temperature, send, signal })
            : await streamWorkersAI(env, messages, model, maxTokens, temperature, send, signal))
          : (candidate === 'openrouter'
            ? await runTextCompletion(env, messages, { provider: 'openrouter', model, maxTokens, temperature, signal })
            : await runWorkersAI(env, messages, model, maxTokens, temperature, signal));
        return i > 0
          ? { ...result, fallbackReason: 'OpenRouter did not answer; Workers AI answered instead.' }
          : result;
      } catch (error) {
        lastError = error;
        if (deltaSent) throw error;
      }
    }
    throw lastError;
  };

  if (wantsStream) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (event) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        };
        const sendTracked = (event) => {
          if (event && event.type === 'delta') deltaSent = true;
          send(event);
        };
        try {
          // A provider that returns the whole answer at once is a completed
          // response, not a progressive stream. The flag tells the client which
          // one it received, so it never pretends one is the other.
          send({ type: 'meta', streaming: true, requestId: crypto.randomUUID().slice(0, 12) });
          const result = await runOnce(sendTracked);
          send({ type: 'done', answer: result.text, provider: result.provider,
                 model: result.model, streamed: deltaSent,
                 ...(result.fallbackReason ? { fallbackReason: result.fallbackReason } : {}) });
        } catch (error) {
          send({ type: 'error', message: clientMessage(error, 'The assistant could not answer.') });
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, {
      headers: {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-store',
        connection: 'keep-alive',
      },
    });
  }

  try {
    const result = await runOnce(null);
    return json({
      choices: [{ message: { role: 'assistant', content: result.text } }],
      provider: result.provider,
      model: result.model,
      ...(result.fallbackReason ? { fallbackReason: result.fallbackReason } : {}),
    });
  } catch (error) {
    return json({ error: 'assistant_unavailable', message: clientMessage(error, 'The assistant could not answer.') }, 503);
  }
}

export async function onRequestGet({ env = {} }) {
  return json({
    ok: true,
    workersAI: hasWorkersAI(env),
    openRouter: hasOpenRouter(env),
    imageGeneration: hasWorkersAI(env),
    provider: hasOpenRouter(env) ? 'openrouter' : (hasWorkersAI(env) ? 'workers-ai' : 'none'),
    defaultModel: hasOpenRouter(env) ? (env.OPENROUTER_MODEL || 'openai/gpt-4o-mini') : WORKERS_MODEL,
    models: [...WORKERS_MODELS],
  });
}

export async function onRequest({ request, env = {} }) {
  if (request.method === 'POST') return onRequestPost({ request, env });
  if (request.method === 'GET') return onRequestGet({ env });
  return json({ error: 'method_not_allowed' }, 405, { allow: 'GET, POST' });
}
