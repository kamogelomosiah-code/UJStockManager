import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTER_COUNT as APP_COUNTS } from '../src/data/books.ts';
import { cleanDays, PLAN_LIMITS as APP_LIMITS } from '../src/lib/plan.ts';
import { STARTER_PLANS } from '../src/data/plans.ts';
import { CHAPTER_COUNT, cleanPlanDays, PLAN_LIMITS } from './plans.mjs';

test('the server checks plans exactly as the app does', () => {
  assert.deepEqual(CHAPTER_COUNT, APP_COUNTS);
  assert.deepEqual(PLAN_LIMITS, APP_LIMITS);
  for (const p of STARTER_PLANS) assert.deepEqual(cleanPlanDays(p.days), cleanDays(p.days), p.id);
  const samples = [
    [[{ book: 'JHN', chapter: 3 }]],
    [[{ book: 'JHN', chapter: 22 }]],
    [[{ book: 'PSA', chapter: 119, from: 9, to: 16, note: 'x' }]],
    [[{ book: 'PSA', chapter: 119, from: 9, to: 8 }]],
    [[{ book: 'constructor', chapter: 1 }]],
    [[]],
    'days',
    Array.from({ length: 50 }, () => Array.from({ length: 30 }, () => ({ book: 'GEN', chapter: 1 }))),
  ];
  for (const s of samples) assert.deepEqual(cleanPlanDays(s), cleanDays(s), JSON.stringify(s).slice(0, 60));
});

test('the server accepts the same verse looks the app offers', async () => {
  const { VERSE_STYLES: APP } = await import('../src/lib/verseImage.ts');
  const { VERSE_STYLES } = await import('./api.mjs');
  assert.deepEqual(VERSE_STYLES, APP.map((s) => s.id));
});
