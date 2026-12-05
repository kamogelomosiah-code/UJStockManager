// Runs the site: serves dist/ and the accounts API (/api/*). This is what `npm start` runs, and what Render runs.
// Settings (environment variables), all optional; without MASTERAPI_URL and MASTERAPI_KEY the site is just the reader, with no sign-in:
//   MASTERAPI_URL, MASTERAPI_KEY   where accounts and saved places are stored
//   SESSION_SECRET                 a long random string that signs sign-in tokens (set it, or everyone is signed out on each restart)
//   APP_URL                        this site's public address, used in links in emails, e.g. https://yourapp.onrender.com
//   ALLOWED_ORIGINS                other sites allowed to call the API, comma separated (e.g. https://kamogelomosiah-code.github.io)
//   SMTP_URL, MAIL_FROM            email for verification and password reset (see docs/ACCOUNTS-SETUP.md)
//   VITE_APP_NAME                  the name used in emails
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApi } from './server/api.mjs';
import { createMailer } from './server/mail.mjs';
import { createMasterApi } from './server/masterapi.mjs';
import { createStatic } from './server/static.mjs';

const env = process.env;
const root = fileURLToPath(new URL('./dist/', import.meta.url));
const port = Number(env.PORT) || 3000;
const serveSite = createStatic(root);

let api = null;
if (env.MASTERAPI_URL && env.MASTERAPI_KEY) {
  let secret = env.SESSION_SECRET;
  if (!secret) {
    secret = randomBytes(32).toString('hex');
    console.warn('[auth] SESSION_SECRET is not set: people will be signed out whenever the server restarts. Set it to a long random string.');
  }
  api = createApi({
    store: createMasterApi({ url: env.MASTERAPI_URL, key: env.MASTERAPI_KEY }),
    mailer: createMailer(env),
    secret,
    appUrl: env.APP_URL || '',
    allowedOrigins: (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
    trustProxy: Boolean(env.RENDER) || env.TRUST_PROXY === '1',
    appName: env.VITE_APP_NAME || 'Daily Bible',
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
