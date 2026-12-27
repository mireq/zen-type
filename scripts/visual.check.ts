// Run node scripts/visual.check.ts with Chrome installed (U9.5). WRITE_VISUAL_BASELINE=1 writes missing or changed baselines.
// shortcut: baselines come from one Linux Chrome with its own font rendering; rewrite them when the browser or machine changes.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DOMParser } from 'linkedom';
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { createServer } from 'vite';
import { parseBook } from '../src/book/html.ts';
import { SETTINGS } from '../src/settings/settings.ts';

const BOOK = 'pride-and-prejudice-demo';
const BASELINES = new URL('visual-baselines/', import.meta.url);
// Antialiasing noise stays under these; a changed color or glyph state does not.
const CHANNEL_TOLERANCE = 24;
const CHANGED_PIXEL_LIMIT = 0.001;
const writeBaselines = process.env['WRITE_VISUAL_BASELINE'] === '1';

const source = readFileSync(new URL(`../public/books/${BOOK}.html`, import.meta.url), 'utf8');
const book = await parseBook(source, new DOMParser() as unknown as globalThis.DOMParser);
const chapter = book.chapters[0]!;
const text = book.text.slice(chapter.start, chapter.end);

/** Correct text, one substituted letter, more correct text, one skipped word, then a resync: every char state on the first lines. */
function scriptedKeys(): string {
	const errorAt = 12;
	const wrong = text[errorAt] === 'x' ? 'q' : 'x';
	const wordStart = text.indexOf(' ', errorAt + 10) + 1;
	const wordEnd = text.indexOf(' ', wordStart) + 1;
	assert.ok(wordStart > 0 && wordEnd - wordStart >= 4 && !text.slice(0, wordEnd + 16).includes('\n'), 'first line too short for the scripted states');
	return text.slice(0, errorAt) + wrong + text.slice(errorAt + 1, wordStart) + text.slice(wordEnd, wordEnd + 16);
}

async function compare(name: string, screenshot: Buffer): Promise<string | undefined> {
	const path = new URL(`${name}.png`, BASELINES);
	if (!existsSync(path)) {
		if (!writeBaselines) return `${name}: no baseline, run with WRITE_VISUAL_BASELINE=1`;
		writeFileSync(path, screenshot);
		return;
	}
	const [actual, expected] = await Promise.all([screenshot, readFileSync(path)].map(image => sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
	let changed = 0;
	const sameSize = actual!.info.width === expected!.info.width && actual!.info.height === expected!.info.height;
	if (sameSize) {
		for (let index = 0; index < actual!.data.length; index += 4) {
			for (let channel = 0; channel < 4; channel++) {
				if (Math.abs(actual!.data[index + channel]! - expected!.data[index + channel]!) > CHANNEL_TOLERANCE) {
					changed++;
					break;
				}
			}
		}
	}
	const share = changed / (actual!.info.width * actual!.info.height);
	if (sameSize && share <= CHANGED_PIXEL_LIMIT) return;
	if (writeBaselines) {
		writeFileSync(path, screenshot);
		return;
	}
	writeFileSync(new URL(`${name}.actual.png`, BASELINES), screenshot);
	return sameSize ? `${name}: ${(share * 100).toFixed(2)}% of pixels changed` : `${name}: size ${actual!.info.width}x${actual!.info.height}, baseline ${expected!.info.width}x${expected!.info.height}`;
}

mkdirSync(BASELINES, { recursive: true });
const failures: string[] = [];
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
try {
	await server.listen();
	// The app follows the browser language, and Chrome on Linux takes it from the environment, not `--lang`.
	const browser = await chromium.launch({ channel: 'chrome', env: { ...process.env, LANG: 'en_US.UTF-8', LANGUAGE: 'en', LC_ALL: 'en_US.UTF-8' } });
	try {
		const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
		page.setDefaultTimeout(15000);
		await page.goto(`${server.resolvedUrls!.local[0]}app/#/book/${BOOK}/1`);
		await page.getByRole('button', { name: 'With errors' }).click();
		await page.locator('#typing-setup header button').click();
		await page.waitForSelector('#input:focus:read-write', { state: 'attached' });
		await page.evaluate(() => document.fonts.ready.then(() => undefined));
		// A blinking caret or a running fade would make every screenshot differ.
		await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' });
		await page.keyboard.type(scriptedKeys());
		await page.waitForFunction(() => ['correct', 'errors', 'skipped'].every(name => (CSS.highlights.get(name)?.size ?? 0) > 0), undefined, { timeout: 3000 })
			.catch(() => failures.push('scripted keys do not show every char state'));
		const firstParagraph = await page.locator('#text p').first().boundingBox();
		assert.ok(firstParagraph, 'no rendered paragraph');
		// The first three lines hold every state and the caret.
		const clip = { x: firstParagraph.x - 8, y: firstParagraph.y - 8, width: firstParagraph.width + 16, height: Math.min(firstParagraph.height, 120) + 16 };
		for (const scheme of SETTINGS.colorScheme.choices) for (const theme of ['light', 'dark']) {
			await page.evaluate(({ scheme, theme }) => {
				const root = document.documentElement;
				root.dataset.colorMode = 'scheme';
				root.dataset.colorScheme = scheme;
				root.dataset.theme = theme;
			}, { scheme, theme });
			const failure = await compare(`${scheme}-${theme}`, await page.screenshot({ clip }));
			if (failure) failures.push(failure);
		}
	}
	finally {
		await browser.close();
	}
}
finally {
	await server.close();
}
for (const failure of failures) console.log(failure);
assert.equal(failures.length, 0, `${failures.length} visual failures`);
console.log('visual check passed');
