/**
 * Veridellindo — the one set of HTTP helpers the API Functions share.
 *
 * A file whose name starts with `_` is not routed by Cloudflare Pages, so this
 * is a library, not an endpoint.
 *
 * Why it exists: `json()`, `sameOrigin()` and `readJsonLimited()` were copied
 * into answer.js, chat.js and image.js. Three copies of a body reader is three
 * places for the byte cap to drift — exactly the failure `_limit.js` documents
 * for the rate limiter, and the reason the counter was moved here too.
 */

/**
 * A JSON response, with the headers every endpoint in this directory sends.
 *
 * `extra` carries what one route needs beyond that: a `Retry-After` on a 429,
 * or an `Allow` on a 405.
 */
export function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...extra,
    },
  });
}

/**
 * A request from this site's own pages, or one with no Origin (curl, tests).
 *
 * A browser sends `Origin` on a cross-origin POST; comparing it with the
 * request's own origin is what stops another site from spending this
 * deployment's Workers AI allowance.
 */
export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

/**
 * Read a request body, refusing anything larger than `maxBytes`.
 *
 * `content-length` is checked first, because a declared oversize body is
 * cheaper to refuse than to read — but it is only a hint, so the byte count is
 * taken again as the stream arrives. Counting `value.byteLength` rather than
 * string length is what keeps the cap honest for non-ASCII text.
 *
 * Returns `{ text }` or `{ tooLarge: true }`; it never throws for a client's
 * input.
 */
export async function readJsonLimited(request, maxBytes) {
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared && declared > maxBytes) return { tooLarge: true };
  if (!request.body) return { text: '' };
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { tooLarge: true };
      }
      chunks.push(value);
    }
  } catch {
    /* The client went away mid-body (or the stream errored). This helper says
     * it never throws for a client's input, and it did: the read rejection
     * escaped to the caller's await and became a 500. An empty body lets the
     * endpoint's own validation answer 400 instead. */
    return { text: '' };
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { text: new TextDecoder().decode(bytes) };
}

/**
 * The sentence a reader sees when a provider fails.
 *
 * A provider's own error text names internal things — which secret is missing,
 * which upstream refused, sometimes a request id — and putting it in the
 * response tells any caller how this deployment is wired. The detail goes to
 * the log with a short reference; the reader gets the fallback plus that
 * reference, which is enough for an operator to find the line.
 *
 * An error the server raised about the *request* (status 400) is safe to show,
 * so it is passed through unchanged.
 */
export function clientMessage(error, fallback) {
  /* `.message` and nothing else. `String(error)` prints the stack, and a stack
   * carries file paths, function names and the shape of this deployment — the
   * one thing a response must never carry. Reading a property other than
   * `stack` is what keeps the trace out of the reply; when the error carries no
   * message the reader gets the fallback, which is already the safer answer. */
  const detail = String(error?.message ?? '').trim();
  if (error?.status === 400 || error?.expose === true) return detail || fallback;
  const id = (globalThis.crypto?.randomUUID?.() || `${Date.now()}`).slice(0, 8);
  if (detail) console.error(`[${id}] ${detail}`);
  return `${fallback} (reference ${id})`;
}
