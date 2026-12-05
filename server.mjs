// Runs the site: serves dist/ and the accounts API (/api/*). This is what `npm start` runs, and what Render runs.
// Settings (environment variables), all optional; without MASTERAPI_URL and MASTERAPI_KEY the site is just the reader, with no sign-in:
//   MASTERAPI_URL, MASTERAPI_KEY   your MasterAPI: it signs people up and in and stores their saved place and settings
//   ALLOWED_ORIGINS                other sites allowed to call the API, comma separated (e.g. https://kamogelomosiah-code.github.io)
//   MASTERAPI_RESET_PATH           only if MasterAPI has a "set new password" call; turns on "Forgot password?" (see docs/ACCOUNTS-SETUP.md)
//   GEMINI_API_KEY                 Google Gemini key for AI Explain, via the Interactions API (without it, MasterAPI's own AI answers)
//   GEMINI_MODEL                   optional Gemini model name; defaults to gemini-4-carbon (see server/gemini.mjs)
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApi } from './server/api.mjs';
import { createGemini } from './server/gemini.mjs';
import { createMasterApi } from './server/masterapi.mjs';
import { createStatic } from './server/static.mjs';

const env = process.env;
const root = fileURLToPath(new URL('./dist/', import.meta.url));
const port = Number(env.PORT) || 3000;
const serveSite = createStatic(root);

let api = null;
if (env.MASTERAPI_URL && env.MASTERAPI_KEY) {
  const master = createMasterApi({ url: env.MASTERAPI_URL, key: env.MASTERAPI_KEY, resetPath: env.MASTERAPI_RESET_PATH || '' });
  const gemini = env.GEMINI_API_KEY ? createGemini({ apiKey: env.GEMINI_API_KEY, ...(env.GEMINI_MODEL ? { model: env.GEMINI_MODEL } : {}) }) : null;
  console.log(gemini ? `[ai] AI Explain uses Gemini (${gemini.model}).` : '[ai] GEMINI_API_KEY not set: AI Explain uses MasterAPI’s AI.');
  api = createApi({
    master,
    ...(gemini ? { ai: gemini } : {}),
    allowedOrigins: (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
    trustProxy: Boolean(env.RENDER) || env.TRUST_PROXY === '1',
  });
} else {
  console.log('[auth] MASTERAPI_URL / MASTERAPI_KEY not set: running as a plain reader, without accounts.');
}

createServer(async (req, res) => {
  if ((req.url || '').startsWith('/api/')) {
    if (api && (await api(req, res))) return;
    // No accounts here: say so plainly, so the app hides sign-in.
    const health = req.url === '/api/health';
    res.writeHead(health ? 200 : 503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(health ? { ok: true, accounts: false } : { error: { code: 'accounts/off', message: 'Accounts are not set up on this site' } }));
    return;
  }
  serveSite(req, res);
}).listen(port, () => console.log(`Listening on http://localhost:${port}`));
