import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatRef } from './refs.ts';

test('references read naturally', () => {
  assert.equal(formatRef('John', 3, [16]), 'John 3:16');
  assert.equal(formatRef('John', 3, [18, 16, 17]), 'John 3:16–18');
  assert.equal(formatRef('John', 3, [16, 17, 20, 22, 23]), 'John 3:16–17, 20, 22–23');
  assert.equal(formatRef('John', 3, []), 'John 3');
});
