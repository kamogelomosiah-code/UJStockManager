import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseInline, parseRichText, plainText } from './richText.ts';

test('bold and italic become marked pieces; other text stays as it is', () => {
  assert.deepEqual(parseInline('God **so** loved the *world*.'), [
    { text: 'God ' },
    { text: 'so', bold: true },
    { text: ' loved the ' },
    { text: 'world', italic: true },
    { text: '.' },
  ]);
  assert.deepEqual(parseInline('2 * 3 = 6 and snake_case_name'), [{ text: '2 * 3 = 6 and snake_case_name' }]);
  // Still arriving: the closing marker is not there yet.
  assert.deepEqual(parseInline('This is **impor'), [{ text: 'This is **impor' }]);
});

test('paragraphs, headings and lists', () => {
  const blocks = parseRichText('First line\nsame paragraph\n\n## Background\n- one\n- two\n\n1. a\n2) b\n\nEnd');
  assert.deepEqual(
    blocks.map((b) => b.type),
    ['p', 'heading', 'ul', 'ol', 'p'],
  );
  assert.equal(blocks[0].type === 'p' && blocks[0].lines.length, 2);
  assert.equal(blocks[2].type === 'ul' && blocks[2].items.length, 2);
});

test('plain text for copying drops the markers', () => {
  assert.equal(plainText('**Love** is *patient*.\n\n- kind\n- humble'), 'Love is patient.\n\n• kind\n• humble');
});
