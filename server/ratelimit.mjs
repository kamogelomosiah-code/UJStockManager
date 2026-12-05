/** Allows `limit` hits per `windowMs` for each key (an address or an email). Held in memory; resets when the server restarts. */
export function createLimiter(limit, windowMs, now = () => Date.now()) {
  const hits = new Map();
  return {
    /** Records a hit; false means "too many, refuse". */
    hit(key) {
      const t = now();
      const recent = (hits.get(key) || []).filter((x) => t - x < windowMs);
      recent.push(t);
      hits.set(key, recent);
      if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((x) => t - x < windowMs)) hits.delete(k);
      return recent.length <= limit;
    },
    reset(key) {
      hits.delete(key);
    },
  };
}
