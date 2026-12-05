// MasterAPI: the shared backend that stores everything for this app (accounts and saved places).
// The key stays on this server; the browser never sees it. Same calls as the archived Stock & Sell app used:
//   GET /api/v1/kv/{key}  ->  { value }   (404 when missing)
//   PUT /api/v1/kv/{key}  <-  { value }
export function createMasterApi({ url, key, fetchImpl = fetch, timeoutMs = 10_000 }) {
  const base = `${String(url).replace(/\/$/, '')}/api/v1`;

  async function call(method, path, body) {
    const res = await fetchImpl(`${base}${path}`, {
      method,
      headers: { 'x-api-key': key, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `MasterAPI answered HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  return {
    /** The saved value, or null when nothing is saved under this key. */
    async get(k) {
      try {
        const r = await call('GET', `/kv/${k}`);
        return r.value ?? null;
      } catch (e) {
        if (e.status === 404) return null;
        throw e;
      }
    },
    async put(k, value) {
      await call('PUT', `/kv/${k}`, { value });
    },
  };
}
