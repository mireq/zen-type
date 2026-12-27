// Run node scripts/input.check.ts [chromium] [firefox] (U9.2, U9.3, U9.4). Chromium is the installed Chrome;
// Firefox needs `npx playwright-core install firefox`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOMParser } from 'linkedom';
import { chromium, firefox, type Browser, type BrowserType, type CDPSession, type Page } from 'playwright-core';
import { createServer } from 'vite';
import { parseBook } from '../src/book/html.ts';
import { inputSequence, LAYOUTS, type DeadKeyStyle, type InputEventFields, type SequenceOptions } from '../src/reader/input-matrix.ts';
import { defaultSettings, serializeSettings, SETTINGS_STORAGE_KEY } from '../src/settings/settings.ts';

const BOOK = 'bozena-nemcova-babicka';
const CHUNK = 24;
const source = readFileSync(new URL(`../public/books/${BOOK}.html`, import.meta.url), 'utf8');
const book = await parseBook(source, new DOMParser() as unknown as globalThis.DOMParser);
const chapter = book.chapters[0]!;
const chapterText = book.text.slice(chapter.start, chapter.end);
// Accents must be typed, so a dead key that loses its accent shows as an error.
const settings = serializeSettings({ ...defaultSettings(), accents: 'require' });

const BROWSERS: Record<string, { type: BrowserType; deadKeys: DeadKeyStyle; launch: () => Promise<Browser> }> = {
	// The app follows the browser language, and Chrome on Linux takes it from the environment, not `--lang`.
	chromium: { type: chromium, deadKeys: 'composition', launch: () => chromium.launch({ channel: 'chrome', env: { ...process.env, LANG: 'en_US.UTF-8', LANGUAGE: 'en', LC_ALL: 'en_US.UTF-8' } }) },
	firefox: { type: firefox, deadKeys: 'composition', launch: () => firefox.launch() },
};

const failures: string[] = [];

async function dispatch(page: Page, events: InputEventFields[]): Promise<void> {
	await page.evaluate(events => {
		const input = document.querySelector('#input')!;
		for (const event of events) {
			const init = { bubbles: true, cancelable: true };
			if (event.type === 'keydown') {
				input.dispatchEvent(new KeyboardEvent('keydown', { ...init, code: event.code, key: event.key, shiftKey: event.shiftKey, altKey: event.altKey, ctrlKey: event.ctrlKey, modifierAltGraph: event.altGraph, modifierCapsLock: event.capsLock, isComposing: event.isComposing }));
			}
			else if (event.type === 'beforeinput') input.dispatchEvent(new InputEvent('beforeinput', { ...init, inputType: event.inputType, data: event.data, isComposing: event.isComposing }));
			else input.dispatchEvent(new CompositionEvent(event.type, { ...init, data: event.type === 'compositionend' ? event.data : '' }));
		}
	}, events);
}

/** Cursor from the chapter meter, and the text each highlight covers in document order. */
async function typingState(page: Page): Promise<{ cursor: number; correct: string; errors: string }> {
	const state = await page.evaluate(() => {
		const text = (name: string) => ([...CSS.highlights.get(name) ?? []] as Range[])
			.sort((first, second) => first.compareBoundaryPoints(Range.START_TO_START, second))
			.join('');
		const meter = document.querySelector<HTMLElement>('#chapter-meter')!;
		return { fraction: Number(meter.style.getPropertyValue('--value')), correct: text('correct'), errors: text('errors') };
	});
	return { cursor: Math.round(state.fraction * chapterText.length), correct: state.correct, errors: state.errors };
}

/** Renders run in the next frame; a timeout leaves the difference to the caller's check. */
async function waitForCursor(page: Page, cursor: number): Promise<void> {
	await page.waitForFunction(({ cursor, length }) => {
		const meter = document.querySelector<HTMLElement>('#chapter-meter')!;
		return Math.round(Number(meter.style.getPropertyValue('--value')) * length) === cursor;
	}, { cursor, length: chapterText.length }, { timeout: 3000 }).catch(() => undefined);
}

/** Checks that everything typed up to `cursor` is correct. */
async function expectTyped(page: Page, name: string, cursor: number): Promise<void> {
	const typed = chapterText.slice(0, cursor);
	await waitForCursor(page, cursor);
	const state = await typingState(page);
	// Highlights cover rendered text, which shows paragraph breaks as block ends, not chars.
	const expected = typed.replaceAll('\n', '');
	const correct = state.correct.replace(/\s+/g, ' ');
	const wanted = expected.replace(/\s+/g, ' ');
	// Only the current page is rendered, so its highlights end the typed text.
	if (state.cursor !== cursor || state.errors || !correct || !wanted.endsWith(correct)) {
		failures.push(`${name}: cursor ${state.cursor} of ${cursor}, errors "${state.errors}", correct ends "${correct.slice(-CHUNK)}", expected "${wanted.slice(-CHUNK)}"`);
	}
}

async function chromiumTrusted(page: Page, client: CDPSession, typeNext: (name: string, run: (text: string) => Promise<void>) => Promise<void>): Promise<void> {
	// Chrome generates the keydown and beforeinput itself from code, key and text.
	await typeNext('chromium trusted qwertz keys', async text => {
		for (const char of text) {
			const enter = char === '\n';
			const stroke = LAYOUTS['qwertz']![char];
			await client.send('Input.dispatchKeyEvent', { type: 'keyDown', code: enter ? 'Enter' : stroke?.code ?? '', key: enter ? 'Enter' : char, text: enter ? '\r' : char, modifiers: stroke?.shift ? 8 : 0 });
			await client.send('Input.dispatchKeyEvent', { type: 'keyUp', code: enter ? 'Enter' : stroke?.code ?? '', key: enter ? 'Enter' : char });
		}
	});
	// IME and dead keys compose through the browser's own composition (U9.4).
	await typeNext('chromium IME composition', async text => {
		for (const word of text.match(/\S+|\s+/g)!) {
			if (/\s/.test(word)) {
				for (const char of word) await page.keyboard.press(char === '\n' ? 'Enter' : 'Space');
				continue;
			}
			for (let length = 1; length <= word.length; length++) await client.send('Input.imeSetComposition', { text: word.slice(0, length), selectionStart: length, selectionEnd: length });
			await client.send('Input.insertText', { text: word });
		}
	});
}

async function checkBrowser(name: string, root: string): Promise<void> {
	const { deadKeys, launch } = BROWSERS[name]!;
	const browser = await launch();
	try {
		const context = await browser.newContext({ locale: 'en-US' });
		await context.addInitScript(([key, value]) => localStorage.setItem(key!, value!), [SETTINGS_STORAGE_KEY, settings]);
		const page = await context.newPage();
		page.setDefaultTimeout(15000);
		page.on('pageerror', error => failures.push(`${name}: page error ${error.message}`));
		page.on('console', message => { if (message.type() === 'error') console.log(`${name} console: ${message.text()} ${message.location().url}:${message.location().lineNumber}`); });
		await page.goto(`${root}app/#/book/${BOOK}/1`);
		// Saved settings skip the setup dialog.
		await page.waitForSelector('#input:focus:read-write', { state: 'attached' });
		await page.evaluate(() => document.fonts.ready.then(() => undefined));
		let cursor = 0;
		const typeNext = async (scenario: string, run: (text: string) => Promise<void>) => {
			const text = chapterText.slice(cursor, cursor + CHUNK);
			await run(text);
			cursor += text.length;
			await expectTyped(page, `${name} ${scenario}`, cursor);
		};
		const replay = (scenario: string, options: SequenceOptions) => typeNext(scenario, text => dispatch(page, inputSequence(text, options).events));

		await typeNext('Playwright keyboard', text => page.keyboard.type(text));
		await page.keyboard.press('X');
		// The engine keeps a wrong key open until later keys align it, so it moves the cursor before it shows as an error.
		await waitForCursor(page, cursor + 1);
		const afterError = await typingState(page);
		if (afterError.cursor !== cursor + 1) failures.push(`${name} wrong key: cursor ${afterError.cursor}, expected ${cursor + 1}`);
		await page.keyboard.press('Backspace');
		await expectTyped(page, `${name} Backspace`, cursor);

		for (const layout of Object.keys(LAYOUTS)) await replay(`${layout} ${deadKeys} dead keys`, { layout, deadKeys });
		if (name === 'chromium') await replay('qwertz windows dead keys', { layout: 'qwertz', deadKeys: 'windows' });
		await replay('Caps Lock', { capsLock: true, deadKeys });
		await replay('IME events', { ime: { at: 2, length: 4 }, deadKeys });
		if (name === 'chromium') await chromiumTrusted(page, await context.newCDPSession(page), typeNext);

		// Caps Lock with lowercase text types capitals: after 3 the note shows, Backspace undoes them.
		const shouted = chapterText.slice(cursor).match(/^(?:[^\p{Ll}\n]*\p{Ll}){3}/u)?.[0];
		assert.ok(shouted, 'no three lowercase letters ahead');
		await dispatch(page, inputSequence(shouted.toUpperCase(), { capsLock: true }).events);
		await page.locator('#capslock').waitFor({ timeout: 3000 }).catch(() => failures.push(`${name}: Caps Lock note stays hidden`));
		for (const _char of shouted) await dispatch(page, [{ type: 'beforeinput', inputType: 'deleteContentBackward', data: null, isComposing: false }]);
		await expectTyped(page, `${name} Caps Lock Backspace`, cursor);
		console.log(`${name} ${browser.version()}: ${cursor} chars typed`);
	}
	finally {
		await browser.close();
	}
}

const selected = process.argv.slice(2);
for (const name of selected) assert.ok(name in BROWSERS, `unknown browser ${name}`);
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
try {
	await server.listen();
	for (const name of selected.length ? selected : Object.keys(BROWSERS)) await checkBrowser(name, server.resolvedUrls!.local[0]!);
}
finally {
	await server.close();
}
for (const failure of failures) console.log(failure);
assert.equal(failures.length, 0, `${failures.length} input failures`);
console.log('input check passed');
