import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeAgo } from './time.ts';

test('times read naturally', () => {
  const now = Date.UTC(2026, 11, 5, 12);
  assert.equal(timeAgo(now - 10_000, now), 'just now');
  assert.equal(timeAgo(now - 5 * 60_000, now), '5 min ago');
  assert.equal(timeAgo(now - 3 * 3600_000, now), '3 h ago');
  assert.equal(timeAgo(now - 26 * 3600_000, now), 'yesterday');
  assert.equal(timeAgo(now - 4 * 86400_000, now), '4 days ago');
});
