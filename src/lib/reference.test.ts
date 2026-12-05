import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReference } from './reference.ts';

test('reads common references', () => {
  assert.deepEqual(parseReference('John 3:16'), { book: 'JHN', chapter: 3, verse: 16 });
  assert.deepEqual(parseReference('jn 3 16'), { book: 'JHN', chapter: 3, verse: 16 });
  assert.deepEqual(parseReference('1 Cor 13'), { book: '1CO', chapter: 13, verse: undefined });
  assert.deepEqual(parseReference('1 john'), { book: '1JN', chapter: 1, verse: undefined });
  assert.deepEqual(parseReference('Ps 23'), { book: 'PSA', chapter: 23, verse: undefined });
  assert.deepEqual(parseReference('psalm 119.105'), { book: 'PSA', chapter: 119, verse: 105 });
  assert.deepEqual(parseReference('Song of Songs 2'), { book: 'SNG', chapter: 2, verse: undefined });
  assert.deepEqual(parseReference('rev'), { book: 'REV', chapter: 1, verse: undefined });
  assert.equal(parseReference('xyz 1'), null);
  assert.equal(parseReference(''), null);
});
