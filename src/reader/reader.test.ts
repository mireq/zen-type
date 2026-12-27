import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textAhead } from './reader.ts';

const text = 'First line.\nThe cat sat. Then it slept well.\nLast.';
const catOffset = text.indexOf('cat');

test('rest of the sentence starts at the word under the cursor', () => {
	assert.equal(textAhead(text, catOffset + 1, undefined, 'en'), 'cat sat.');
	assert.equal(textAhead(text, text.indexOf('it'), undefined, 'en'), 'it slept well.');
});

test('a word count stops after that many words and stays in the paragraph', () => {
	assert.equal(textAhead(text, catOffset, 3, 'en'), 'cat sat. Then');
	assert.equal(textAhead(text, text.indexOf('slept'), 10, 'en'), 'slept well.');
});

test('cursor on a space or at an empty paragraph', () => {
	assert.equal(textAhead(text, catOffset - 1, 1, 'en'), 'cat');
	assert.equal(textAhead('a\n\nb', 2, undefined, 'en'), '');
});
