import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BOOKS } from './books.ts';
import { LANGUAGES, TRANSLATIONS } from './translations.ts';

const root = new URL('../../public/bibles/', import.meta.url);

test('every translation listed has its files, and every folder is listed', () => {
  const ids = TRANSLATIONS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
  const folders = readdirSync(root).sort();
  assert.deepEqual(folders, [...ids].sort());
  const codes = new Set(BOOKS.map((b) => b.code));
  for (const t of TRANSLATIONS) {
    const counts: Record<string, number> = JSON.parse(readFileSync(new URL(`${t.id}/books.json`, root), 'utf8'));
    const books = Object.keys(counts);
    assert.ok(books.length > 0, `${t.id} has books`);
    for (const code of books) {
      assert.ok(codes.has(code), `${t.id}: ${code} is a known book`);
      assert.ok(existsSync(new URL(`${t.id}/${code}.json`, root)), `${t.id}/${code}.json exists`);
    }
    // A whole Bible has all 66 books; a partial one says what it has.
    if (books.length < 66) assert.ok(t.scope, `${t.id} has ${books.length} books, so it needs a scope`);
    else assert.equal(t.scope, undefined, `${t.id} is a whole Bible`);
  }
});

test('the picker shows English first and every translation once', () => {
  assert.equal(LANGUAGES[0].english, 'English');
  assert.equal(LANGUAGES.flatMap((g) => g.translations).length, TRANSLATIONS.length);
  const rest = LANGUAGES.slice(1).map((g) => g.english);
  assert.deepEqual(rest, [...rest].sort((a, b) => a.localeCompare(b)));
});

test('ids fit what the server accepts for shared posts', () => {
  for (const t of TRANSLATIONS) assert.match(t.id, /^[A-Za-z0-9]{2,16}$/);
});
