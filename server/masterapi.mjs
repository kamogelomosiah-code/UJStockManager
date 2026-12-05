// MasterAPI: Duduzile's own backend. It signs people up and in, stores their saved data and sends the email codes.
// The app key stays on this server; the browser never sees it. Paths and bodies follow MasterAPI's own SDK:
//   POST /auth/register {email,password}  POST /auth/login {email,password}  GET /auth/me (Bearer token)
//   GET|PUT /kv/<key> {value}             POST /otp/send {to}                 POST /otp/verify {to,code} -> {valid}
// Set MASTERAPI_RESET_PATH only if MasterAPI offers a "set a new password" call (see docs/ACCOUNTS-SETUP.md).
export class MasterError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function createMasterApi({ url, key, resetPath = '', fetchImpl = fetch, timeoutMs = 15_000 }) {
  const base = `${String(url).replace(/\/$/, '')}/api/v1`;

  async function call(method, path, { body, token } = {}) {
    const res = await fetchImpl(`${base}${path}`, {
      method,
      headers: {
        'x-api-key': key,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = typeof data.error === 'string' ? data.error : data.error?.message || data.message || `MasterAPI answered HTTP ${res.status}`;
      throw new MasterError(res.status, msg);
    }
    return data;
  }

  const session = (r) => ({ token: r.token, user: r.user });

  return {
    canResetPassword: Boolean(resetPath),
    register: async (email, password) => session(await call('POST', '/auth/register', { body: { email, password } })),
    login: async (email, password) => session(await call('POST', '/auth/login', { body: { email, password } })),
    /** The signed-in user for this token, or null when the token is not (or no longer) valid. */
    async me(token) {
      try {
        const r = await call('GET', '/auth/me', { token });
        return r.user ?? r;
      } catch (e) {
        if (e.status === 401 || e.status === 403) return null;
        throw e;
      }
    },
    async kvGet(k) {
      try {
        return (await call('GET', `/kv/${k}`)).value ?? null;
      } catch (e) {
        if (e.status === 404) return null;
        throw e;
      }
    },
    async kvPut(k, value) {
      await call('PUT', `/kv/${k}`, { body: { value } });
    },
    otpSend: (to) => call('POST', '/otp/send', { body: { to } }),
    async otpVerify(to, code) {
      try {
        return Boolean((await call('POST', '/otp/verify', { body: { to, code } })).valid);
      } catch (e) {
        if (e.status === 400 || e.status === 404) return false;
        throw e;
      }
    },
    /** Sets a new password once the email code has been checked. Needs MASTERAPI_RESET_PATH. */
    async setPassword(email, password) {
      if (!resetPath) throw new MasterError(501, 'Password reset is not set up');
      await call('POST', resetPath, { body: { email, password } });
    },
  };
}
