// Try everything on your own computer, accounts included, with no MasterAPI account:
//   npm run dev:local
// Starts a pretend MasterAPI (in memory), the real accounts server on :3001 (emails are printed here, not sent),
// and the website on :3000, which forwards /api to the server.
import { spawn } from 'node:child_process';
import { createMockMasterApi } from '../server/mockMasterApi.mjs';

const mock = createMockMasterApi({ key: 'dev-key' });
mock.server.listen(4500, () => console.log('Pretend MasterAPI on :4500 (data is lost when you stop this)'));

const env = {
  ...process.env,
  MASTERAPI_URL: 'http://localhost:4500',
  MASTERAPI_KEY: 'dev-key',
  SESSION_SECRET: 'dev-only-secret-dev-only-secret',
  APP_URL: 'http://localhost:3000',
  MAIL_DRIVER: 'console',
  PORT: '3001',
};
const run = (cmd, args, extra = {}) => spawn(cmd, args, { stdio: 'inherit', env: { ...env, ...extra } });
const api = run('node', ['server.mjs']);
const web = run('npx', ['vite'], { VITE_DEV_API: 'http://localhost:3001' });
const stop = () => [api, web].forEach((p) => p.kill());
process.on('SIGINT', stop);
process.on('exit', stop);
