/**
 * Veridellindo — the one caller rate limiter the API Functions share.
 *
 * A file whose name starts with `_` is not routed by Cloudflare Pages, so this
 * is a library, not an endpoint.
 *
 * Why it exists: chat.js and image.js each grew their own copy of the same
 * counter, and answer.js grew none at all — a script outside a browser could
 * post to /api/chat and run two Workers AI inferences per request with no
 * limit. One implementation keeps the policy identical everywhere.
 *
 * These counters live in one isolate: they are a fast local guard, not a global
 * quota. A Cloudflare WAF rate limit in front of /api/* is still the real cap.
 */

/** The caller's address. Cloudflare appends the address it saw to the END of
 *  X-Forwarded-For and keeps anything the client sent in front of it, so the
 *  first entry is caller-supplied and the last one is the real client. Bucketing
 *  on the first entry let a script mint a fresh bucket per request by sending
 *  its own chain. */
export function callerKey(request) {
  return request.headers.get('cf-connecting-ip')
    || request.headers.get('x-forwarded-for')?.split(',').pop()?.trim()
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

  function overLimit(request) {
    const key = callerKey(request);
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);

    /* Refuse before recording. The refused call used to add its own timestamp
     * to the bucket that refused it, so a caller who kept retrying could never
     * drain: at one request a second, a bucket of three never emptied again.
     * Every caller behind one NAT shared that fate. */
    if (recent.length >= limit) {
      hits.set(key, recent);
      return true;
    }

    recent.push(now);
    hits.set(key, recent);

    if (hits.size > maxKeys) {
      for (const [other, times] of hits) {
        if (!times.length || now - times[times.length - 1] >= windowMs) hits.delete(other);
      }
      /* Still over the ceiling (a burst of live callers). Map order is
       * insertion order and re-setting an existing key does not move it, so
       * walking the keys dropped the longest-known callers — usually the
       * busiest — and reset their count to zero, which is the bypass this
       * limiter exists to prevent. The least recently seen bucket goes first. */
      let excess = hits.size - maxKeys;
      if (excess > 0) {
        const byRecency = [...hits.entries()]
          .sort((a, b) => (a[1][a[1].length - 1] || 0) - (b[1][b[1].length - 1] || 0));
        for (const [other] of byRecency) {
          if (excess-- <= 0) break;
          hits.delete(other);
        }
      }
    }

    return false;
  }

  /**
   * How long the caller should wait, in whole seconds.
   *
   * A 429 used to carry a fixed `Retry-After: 60` whether the window had 58
   * seconds left or one, so a client that honoured the header sat idle for a
   * minute when a second would have done. The oldest request in the caller's
   * window is the one that has to expire first, so the wait is measured from
   * it. Never zero: a 429 that says "wait 0 seconds" invites a hot retry loop.
   */
  overLimit.retryAfter = function retryAfter(request) {
    const recent = hits.get(callerKey(request));
    if (!recent || !recent.length) return 0;
    const waitMs = recent[0] + windowMs - Date.now();
    return Math.max(1, Math.ceil(waitMs / 1000));
  };

  return overLimit;
}
