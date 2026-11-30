/**
 * Veridellindo — the one caller rate limiter the API Functions share.
 *
 * A file whose name starts with `_` is not routed by Cloudflare Pages, so this
 * is a library, not an endpoint.
 *
 * Why it exists: chat.js and image.js each grew their own copy of the same
 * counter, and answer.js grew none at all — a script outside a browser could
 * post to /api/answer and run two Workers AI inferences per request with no
 * limit. One implementation keeps the policy identical everywhere.
 *
 * These counters live in one isolate: they are a fast local guard, not a global
 * quota. A Cloudflare WAF rate limit in front of /api/* is still the real cap.
 */

/** The caller's address. The first X-Forwarded-For entry is the client; the
 *  rest are proxies. Using the whole header let a client mint a fresh bucket
 *  by sending its own chain. */
export function callerKey(request) {
  return request.headers.get('cf-connecting-ip')
    || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || 'unknown';
}

/**
 * Build a limiter: at most `limit` calls per caller inside `windowMs`.
 *
 * Memory stays bounded by evicting expired buckets when the map grows past
 * `maxKeys`. It used to call `clear()` instead, which handed every caller a
 * fresh allowance the moment a burst filled the map — the limiter was trivial
 * to reset. Expired buckets are the only ones dropped, so a live caller keeps
 * its count.
 */
export function createLimiter({ windowMs, limit, maxKeys = 5000 }) {
  const hits = new Map();

  return function overLimit(request) {
    const key = callerKey(request);
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    recent.push(now);
    hits.set(key, recent);

    if (hits.size > maxKeys) {
      for (const [other, times] of hits) {
        if (!times.length || now - times[times.length - 1] >= windowMs) hits.delete(other);
      }
      // Still over the ceiling (a burst of live callers): drop the oldest
      // inserted buckets, never the whole map.
      let excess = hits.size - maxKeys;
      for (const other of hits.keys()) {
        if (excess-- <= 0) break;
        hits.delete(other);
      }
    }

    return recent.length > limit;
  };
}
