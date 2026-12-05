import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { createStatic } from './static.mjs';

test('pre-built pages are served, verse addresses get their chapter, made-up addresses get a 404', async () => {
  const root = mkdtempSync(join(tmpdir(), 'site-')) + sep;
  writeFileSync(join(root, 'index.html'), 'home');
  writeFileSync(join(root, '404.html'), 'app');
  mkdirSync(join(root, 'read/JHN/3'), { recursive: true });
  writeFileSync(join(root, 'read/JHN/3/index.html'), 'john 3');
  const server = createServer(createStatic(root));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = async (p) => {
    const r = await fetch(base + p);
    return [r.status, await r.text()];
  };
  assert.deepEqual(await get('/'), [200, 'home']);
  assert.deepEqual(await get('/read/JHN/3'), [200, 'john 3']);
  assert.deepEqual(await get('/read/JHN/3/'), [200, 'john 3']);
  assert.deepEqual(await get('/read/JHN/3/16'), [200, 'john 3']);
  assert.deepEqual(await get('/nothing-here'), [404, 'app']);
  assert.equal((await get('/../etc/passwd'))[0], 404);
  server.close();
});
