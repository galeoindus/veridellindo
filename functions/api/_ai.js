/**
 * Shared text-model gateway for Cloudflare Pages Functions.
 * OPENROUTER_API_KEY is a Cloudflare Pages Secret, never a client setting.
 */
export const DEFAULT_OPENROUTER_MODEL = 'openai/gpt-4o-mini';
/* One deadline per kind of call. A complete answer, not a connect handshake,
 * is what a stream has to wait for: at 60 s a cited answer of any length was
 * cut off mid-sentence, and the client's own budget is 150 s. */
export const COMPLETION_TIMEOUT_MS = 60_000;
export const STREAM_TIMEOUT_MS = 120_000;
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

/**
 * Reject if `promise` has not settled in `ms`.
 *
 * Every outbound model call in this directory needs a deadline; image.js had
 * one and chat.js did not, so a stalled model held the request open until the
 * platform killed it, after the caller's rate-limit slot was already spent.
 */
export function withTimeout(promise, ms, label = 'model call', signal) {
  let timer;
  let onAbort;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error(`${label} timed out`), { status: 504 })), ms);
    /* A reader who cancels the request is not waiting for the answer any more;
     * the provider call used to run to its own timeout regardless. */
    if (signal) {
      const abort = () => reject(Object.assign(new Error(`${label} aborted`), { name: 'AbortError' }));
      if (signal.aborted) abort();
      else { onAbort = abort; signal.addEventListener('abort', abort, { once: true }); }
    }
  });
  return Promise.race([promise, timeout]).finally(() => {
    clearTimeout(timer);
    if (signal && onAbort) signal.removeEventListener('abort', onAbort);
  });
}

export function hasOpenRouter(env = {}) {
  return typeof env.OPENROUTER_API_KEY === 'string' && env.OPENROUTER_API_KEY.trim().length > 0;
}
export function hasWorkersAI(env = {}) {
  return Boolean(env?.AI && typeof env.AI.run === 'function');
}

/**
 * A configuration error, which is safe to show the caller.
 *
 * It says what this deployment lacks — no provider, no binding — and names no
 * secret and no upstream response. `clientMessage()` passes an error carrying
 * `expose` straight through, so the operator reading the page learns what to
 * fix while a provider's own failure text stays in the log.
 */
function configError(message) {
  return Object.assign(new Error(message), { expose: true });
}

/**
 * The text providers to try for a request, in the order they are tried.
 *
 * Auto is OpenRouter first — the preferred provider — with the Workers AI
 * binding after it, so an OpenRouter failure is answered by the binding
 * instead of ending the turn. An explicit choice is exactly that provider:
 * asking for OpenRouter must never come back labelled as Workers AI.
 */
export function textProviderChain(env = {}, requested = 'auto') {
  if (requested === 'workers-ai') return ['workers-ai'];
  if (requested === 'openrouter') {
    if (!hasOpenRouter(env)) throw configError('OpenRouter is not configured on this deployment');
    return ['openrouter'];
  }
  if (requested !== 'auto') throw configError('Unsupported AI provider');
  const chain = [];
  if (hasOpenRouter(env)) chain.push('openrouter');
  if (hasWorkersAI(env)) chain.push('workers-ai');
  if (!chain.length) throw configError('No text AI provider is configured (Workers AI or OpenRouter)');
  return chain;
}

export function resolveTextProvider(env = {}, requested = 'auto') {
  return textProviderChain(env, requested)[0];
}
export function configuredOpenRouterModel(env = {}) {
  const configured = String(env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL).trim();
  const allowed = String(env.OPENROUTER_ALLOWED_MODELS || '').split(',').map(x => x.trim()).filter(Boolean);
  const valid = value => /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,119}$/.test(value);
  if (allowed.length) {
    const safe = allowed.filter(valid);
    if (!safe.length) throw new Error('OPENROUTER_ALLOWED_MODELS contains no valid model IDs');
    return safe.includes(configured) ? configured : safe[0];
  }
  if (!valid(configured)) throw new Error('OPENROUTER_MODEL is not a valid model ID');
  return configured;
}
function contentText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.filter(p => p && typeof p.text === 'string').map(p => p.text).join('');
  return '';
}
async function openRouterResponse(env, messages, { maxTokens = 2048, temperature = 0.6, stream = false, timeoutMs = COMPLETION_TIMEOUT_MS, signal } = {}) {
  const model = configuredOpenRouterModel(env);
  const fetcher = typeof env.OPENROUTER_FETCH === 'function' ? env.OPENROUTER_FETCH : fetch;
  const response = await fetcher(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + env.OPENROUTER_API_KEY.trim(),
      'Content-Type': 'application/json',
      Accept: stream ? 'text/event-stream' : 'application/json',
      'HTTP-Referer': 'https://veridellindo.pages.dev/',
      'X-Title': 'Veridellindo',
    },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature, stream }),
    /* The deadline and the caller's own abort together: a client that goes
     * away cancels the outbound request as well as the deadline doing it. */
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error('OpenRouter request failed (' + response.status + ')');
  return { response, model };
}
async function runOpenRouterText(env, messages, { maxTokens, temperature, signal }) {
  const { response, model: actualModel } = await openRouterResponse(env, messages, { maxTokens, temperature, signal });
  const data = await response.json();
  const text = contentText(data?.choices?.[0]?.message?.content);
  if (!text.trim()) throw new Error('OpenRouter returned an empty answer');
  return { text, provider: 'openrouter', model: actualModel };
}

async function runWorkersText(env, messages, { model, maxTokens, temperature, signal }) {
  if (!hasWorkersAI(env)) throw configError('Workers AI is not bound to this deployment');
  const chosen = model || '@cf/google/gemma-4-26b-a4b-it';
  const result = await withTimeout(
    env.AI.run(chosen, { messages, max_tokens: maxTokens, temperature, stream: false }),
    COMPLETION_TIMEOUT_MS,
    'Workers AI call',
    signal,
  );
  const text = typeof result === 'string' ? result : (result?.response || result?.output_text || result?.choices?.[0]?.message?.content || '');
  if (!String(text).trim()) throw new Error('Workers AI returned an empty answer');
  return { text: String(text), provider: 'workers-ai', model: chosen };
}

export async function runTextCompletion(env, messages, { provider = 'auto', model = '', maxTokens = 2048, temperature = 0.6, signal } = {}) {
  const chain = textProviderChain(env, provider);
  let lastError;
  for (let i = 0; i < chain.length; i += 1) {
    const candidate = chain[i];
    try {
      const result = candidate === 'openrouter'
        ? await runOpenRouterText(env, messages, { maxTokens, temperature, signal })
        : await runWorkersText(env, messages, { model, maxTokens, temperature, signal });
      return i > 0 ? { ...result, fallbackReason: 'OpenRouter did not answer; Workers AI answered instead.' } : result;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}
export async function streamOpenRouter(env, messages, { maxTokens = 2048, temperature = 0.6, send, signal } = {}) {
  const { response, model } = await openRouterResponse(env, messages, { maxTokens, temperature, stream: true, timeoutMs: STREAM_TIMEOUT_MS, signal });
  if (!response.body) throw new Error('OpenRouter did not return a response stream');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  const consume = chunk => {
    for (const line of chunk.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      let event;
      try { event = JSON.parse(payload); } catch { continue; }
      const piece = contentText(event?.choices?.[0]?.delta?.content);
      if (piece) { full += piece; send({ type: 'delta', text: piece }); }
      if (event?.error) throw new Error('OpenRouter streaming request failed');
    }
  };
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    consume(lines.join('\n'));
  }
  buffer += decoder.decode();
  consume(buffer);
  if (!full.trim()) throw new Error('OpenRouter streamed an empty answer');
  return { text: full, provider: 'openrouter', model };
}
