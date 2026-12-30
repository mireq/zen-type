import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOMParser } from 'linkedom';
import { mergeWithNext, skipParagraph, splitAt } from './fixes.ts';
import { parseBook } from './html.ts';

const parser = new DOMParser() as unknown as globalThis.DOMParser;
const source = `<article lang="en" data-title="Book" data-author="Author">
<section aria-label="One">
<h1>One</h1>
<p>First paragraph of the first chapter.</p>
<hr>
<p>Second <em>paragraph</em>.</p>
</section>
<section aria-label="Two">
<h1>Two</h1>
<p>Last.</p>
</section>
</article>
`;

const titles = (book: Awaited<ReturnType<typeof parseBook>>) => book.chapters.map((chapter) => chapter.title);

test('skipping a paragraph drops its scene break when nothing follows it', async () => {
	const book = await parseBook(skipParagraph(await parseBook(source, parser), 0, 2), parser);
	assert.equal(book.text, 'One\nFirst paragraph of the first chapter.\nTwo\nLast.');
	assert.ok(!book.chapters[0]!.html.includes('<hr>'));
});

test('skipping the only paragraphs of a chapter removes the chapter', async () => {
	let book = await parseBook(source, parser);
	book = await parseBook(skipParagraph(book, 1, 1), parser);
	book = await parseBook(skipParagraph(book, 1, 0), parser);
	assert.deepEqual(titles(book), ['One']);
});

test('merging keeps the first title and every paragraph', async () => {
	const original = await parseBook(source, parser);
	const book = await parseBook(mergeWithNext(original, 0), parser);
	assert.deepEqual(titles(book), ['One']);
	assert.equal(book.text, original.text);
	assert.throws(() => mergeWithNext(original, 1));
});

test('splitting keeps the text and titles the new chapter', async () => {
	const original = await parseBook(source, parser);
	const atHeading = await parseBook(splitAt(await parseBook(mergeWithNext(original, 0), parser), 0, 3), parser);
	assert.deepEqual(titles(atHeading), ['One', 'Two']);
	assert.equal(atHeading.chapters[1]!.metadataTitle, false);
	const atScene = await parseBook(splitAt(original, 0, 2), parser);
	assert.equal(atScene.text, original.text);
	assert.deepEqual(titles(atScene), ['One', 'Second paragraph.', 'Two']);
	assert.equal(atScene.chapters[1]!.metadataTitle, true);
	assert.ok(!atScene.chapters[0]!.html.includes('<hr>'));
	assert.throws(() => splitAt(original, 0, 0));
});
