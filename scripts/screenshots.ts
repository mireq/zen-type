// Run node scripts/screenshots.ts with Chrome installed: framed README screenshots go to wiki/screenshots/, plain ones and the seeded profile to screenshots/ (gitignored).
// The first run replays about three months of simulated sessions through the engine, recorder and flushes in Node,
// so stats come from the same aggregates as real use, and imports them as a backup. RESEED=1 starts from an empty profile.
import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { DOMParser } from 'linkedom';
import { chromium, type BrowserContext, type Page } from 'playwright-core';
import sharp from 'sharp';
import { createServer } from 'vite';
import { parseBook } from '../src/book/html.ts';
import typingMap from '../src/engine/typing-map.json' with { type: 'json' };
import { rng, typist } from '../src/engine/typist.ts';
import { Engine, ENGINE_VERSION } from '../src/engine/engine.ts';
import { recordFlush, Recorder } from '../src/store/recorder.ts';
import { CharStats } from '../src/store/stats.ts';
import { exportBackup, localDay, PROGRESS_CONTEXT_CHARS, saveFlush, saveLastChapter, SessionClock, toRecord } from '../src/store/storage.ts';

const OUTPUT = new URL('../screenshots/', import.meta.url);
// The README links the framed images from the GitHub wiki repository, cloned into `wiki/`.
const PUBLISHED = new URL('../wiki/screenshots/', import.meta.url);
const PROFILE = new URL('.profile/', OUTPUT);
const SEEDED = new URL('.seeded', PROFILE);
const SHOOT_PROFILE = new URL('.shoot-profile/', OUTPUT);
// IndexedDB belongs to the origin, so the port must stay the same between runs.
const PORT = 5199;
const DAY_MS = 86_400_000;
const HISTORY_DAYS = 92;
const VIEWPORT = { width: 1440, height: 900 };
const SCALE = 2;
// Reading order of the simulated user; the first book is the long one in progress.
const BOOKS = ['jane-austen-pride-and-prejudice', 'lewis-carroll-alices-adventures-in-wonderland', 'jack-london-the-call-of-the-wild', 'kakuzo-okakura-the-book-of-tea'];
const MAIN_BOOK = BOOKS[0]!;

interface Key { key: string; code: string; shift: boolean; delay: number }
interface Reading { text: string; textHash: string; chapters: { start: number; end: number }[]; chapter: number; offset: number; engine: Engine; flags?: Uint8Array }

const SHIFTED_PUNCTUATION: Record<string, string> = { '!': 'Digit1', '?': 'Slash', ':': 'Semicolon', '"': 'Quote', '(': 'Digit9', ')': 'Digit0', '_': 'Minus' };
const PUNCTUATION: Record<string, string> = { ',': 'Comma', '.': 'Period', ';': 'Semicolon', "'": 'Quote', '-': 'Minus', '/': 'Slash', ' ': 'Space', '\n': 'Enter', '\b': 'Backspace' };

/** US layout code of a typed char; unknown chars get no code, like an IME. */
function keyCode(key: string): { code: string; shift: boolean } {
	if (/^[a-z]$/.test(key)) return { code: `Key${key.toUpperCase()}`, shift: false };
	if (/^[A-Z]$/.test(key)) return { code: `Key${key}`, shift: true };
	if (/^[0-9]$/.test(key)) return { code: `Digit${key}`, shift: false };
	if (SHIFTED_PUNCTUATION[key]) return { code: SHIFTED_PUNCTUATION[key], shift: true };
	return { code: PUNCTUATION[key] ?? '', shift: false };
}

/** One session of keys from the reading position; `skill` from 0 to 1 raises speed and accuracy over the months. */
function sessionKeys(reading: Reading, keyCount: number, skill: number, seed: number): Key[] {
	const random = rng(seed);
	const chapterEnd = reading.chapters[reading.chapter]!.end;
	const actions = typist(reading.text, reading.offset, keyCount, seed, {
		alternatives: typingMap, errorRate: 0.045 - 0.025 * skill, correct: 0.55 + 0.3 * skill, burst: 0.0008, wordSkip: 0, lineSkip: 0,
	});
	const end = actions.findIndex(action => action.truth >= chapterEnd);
	const typed = end === -1 ? actions : actions.slice(0, end + 1);
	const meanInterval = 60_000 / ((44 + 30 * skill) * 5);
	const keys: Key[] = [];
	let previous = '';
	for (const action of typed) {
		// Log-normal intervals: most keys near the mean, a long tail of hesitations.
		const gaussian = Math.sqrt(-2 * Math.log(random() || 1e-9)) * Math.cos(2 * Math.PI * random());
		let delay = meanInterval * Math.exp(0.38 * gaussian - 0.07);
		const { code, shift } = keyCode(action.key);
		if (shift) delay *= 1.4;
		if (previous === ' ') delay *= 1.15;
		if (previous === '\n') delay += 500 + random() * 900;
		if (action.key === '\b') delay += 180;
		if (random() < 0.002) delay += 1500 + random() * 2500;
		keys.push({ key: action.key, code, shift, delay: Math.round(delay * 10) / 10 });
		previous = action.key;
	}
	reading.offset = typed.at(-1)?.truth ?? reading.offset;
	return keys;
}

/** Replaces the clock with one that starts at `?clock=` epoch ms and moves only by real time plus `__clock.advance`. */
function shiftedClock(): void {
	const start = Number(new URLSearchParams(location.search).get('clock'));
	if (!start) return;
	const realNow = performance.now.bind(performance);
	let shift = start - (performance.timeOrigin + realNow());
	performance.now = () => realNow() + shift;
	const epochNow = (): number => performance.timeOrigin + performance.now();
	const RealDate = Date;
	globalThis.Date = class extends RealDate {
		constructor(...parts: []) {
			if (parts.length) super(...parts);
			else super(epochNow());
		}
		static override now(): number {
			return epochNow();
		}
	} as DateConstructor;
	(globalThis as unknown as { __clock: { advance(ms: number): void } }).__clock = { advance: (ms: number) => { shift += ms; } };
}

/** Types `keys` into the sink as keydown plus beforeinput, the events a real keyboard sends. */
async function typeKeys(keys: Key[]): Promise<void> {
	const clock = (globalThis as unknown as { __clock: { advance(ms: number): void } }).__clock;
	const input = document.querySelector<HTMLTextAreaElement>('#input')!;
	input.focus();
	for (let index = 0; index < keys.length; index++) {
		const { key, code, shift, delay } = keys[index]!;
		clock.advance(delay);
		const name = key === '\b' ? 'Backspace' : key === '\n' ? 'Enter' : key;
		input.dispatchEvent(new KeyboardEvent('keydown', { key: name, code, shiftKey: shift, bubbles: true, cancelable: true }));
		const inputType = key === '\b' ? 'deleteContentBackward' : key === '\n' ? 'insertParagraph' : 'insertText';
		input.dispatchEvent(new InputEvent('beforeinput', { inputType, data: inputType === 'insertText' ? key : null, bubbles: true, cancelable: true }));
		// Message events are not throttled like timers in a page Chrome treats as background.
		if (index % 50 === 49) await new Promise(resolve => {
			const channel = new MessageChannel();
			channel.port1.onmessage = resolve;
			channel.port2.postMessage(undefined);
		});
	}
	dispatchEvent(new Event('pagehide'));
}

/** Saved cursor of a chapter, read through the app's own storage module. */
async function storedOffset({ bookId, chapter }: { bookId: string; chapter: number }): Promise<number | undefined> {
	const storagePath = '/src/store/storage.ts';
	const storage = await import(storagePath) as typeof import('../src/store/storage.ts');
	return (await storage.loadProgress(bookId, chapter))?.offset;
}

async function openChapter(page: Page, base: string, bookId: string, chapter: number, clock: number): Promise<void> {
	await page.goto(`${base}app/?clock=${Math.round(clock)}#/book/${bookId}/${chapter + 1}`);
	// The sink turns writable before the book loads; rendered text means input reaches the engine.
	await page.waitForSelector('#input:read-write', { state: 'attached' });
	await page.waitForSelector('#text p');
	// A profile that never typed in the app shows the setup dialog once, a moment after the text.
	const setup = page.locator('#typing-setup[open]');
	if (await setup.waitFor({ timeout: 3000 }).then(() => true, () => false)) {
		await page.getByRole('button', { name: 'With errors' }).click();
		await setup.locator('header button').click();
	}
	await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/** Days with practice: every day of the last three weeks for a visible streak, about two days in three before. */
function practiceDays(today: number, random: () => number): number[] {
	const days: number[] = [];
	for (let back = HISTORY_DAYS; back >= 1; back--) if (back <= 21 || random() < 0.66) days.push(today - back * DAY_MS);
	return days;
}

async function loadReading(bookId: string): Promise<Reading> {
	const book = await parseBook(readFileSync(new URL(`../public/books/${bookId}.html`, import.meta.url), 'utf8'), new DOMParser() as unknown as globalThis.DOMParser);
	// The main book opens with a long preface that a reader would skip.
	const chapter = bookId === MAIN_BOOK ? 1 : 0;
	const reading = { text: book.text, textHash: book.textHash, chapters: book.chapters, chapter, offset: book.chapters[chapter]!.start };
	return { ...reading, engine: chapterEngine(reading) };
}

function chapterEngine(reading: Pick<Reading, 'text' | 'chapters' | 'chapter'>): Engine {
	const { start, end } = reading.chapters[reading.chapter]!;
	return new Engine(reading.text, { chapter: [start, end], alternatives: typingMap });
}

/** Types one session like a page load of typing.ts: fresh session clock and CharStats, a flush every 200 keys and at the end. */
async function typeSession(bookId: string, reading: Reading, startedAt: number, keyCount: number, skill: number, seed: number): Promise<void> {
	const { engine, textHash } = reading;
	const chapter = reading.chapter;
	const { start, end } = reading.chapters[chapter]!;
	reading.offset = engine.cursor();
	const keys = sessionKeys(reading, keyCount, skill, seed);
	const clock = new SessionClock();
	const charStats = new CharStats();
	if (reading.flags) charStats.restoreFlags(start, reading.flags);
	let recorder: Recorder | undefined;
	let t = startedAt;
	const flush = async (): Promise<void> => {
		const session = clock.current!;
		const flushed = recordFlush(engine.drain(), recorder!, charStats, session);
		// As typing.ts saves it; the book page reads chapter progress from this position only.
		const offset = engine.cursor();
		const position = { offset, context: reading.text.slice(offset, offset + PROGRESS_CONTEXT_CHARS), updatedAt: t, sessionId: session.sessionId };
		await saveFlush(toRecord(bookId, chapter, textHash, engine.state(), charStats.flags(start, end), position), flushed.session, flushed.chunk, flushed.stats, localDay(t));
		const { errorsByType, matchedChars, latencyHistogram, series } = flushed.session;
		Object.assign(session, { errorsByType, matchedChars, latencyHistogram, series });
	};
	let finished = false;
	for (const [index, { key, code, shift, delay }] of keys.entries()) {
		t += delay;
		const header = clock.input(t, bookId, textHash, engine.cursor(), ENGINE_VERSION);
		if (header) recorder = new Recorder(header);
		const physical = { code, shift, alt: false, repeat: false, composed: false };
		if (key === '\b') engine.backspace(t, physical);
		else if (engine.key(key, t, physical).cursor === engine.chapterEnd) {
			engine.finishChapter();
			finished = true;
			break;
		}
		if (index % 200 === 199) await flush();
	}
	await flush();
	reading.flags = charStats.flags(start, end);
	if (finished && chapter + 1 < reading.chapters.length) {
		reading.chapter++;
		reading.engine = chapterEngine(reading);
		delete reading.flags;
	}
	// The app moves on after a finished chapter, so the book reopens at the next one.
	await saveLastChapter(bookId, reading.chapter);
}

/** Replays about three months of practice into fake-indexeddb in Node, then restores its backup into the browser profile. */
async function seed(context: BrowserContext, base: string): Promise<void> {
	const readings = new Map<string, Reading>();
	for (const bookId of BOOKS) readings.set(bookId, await loadReading(bookId));
	const random = rng(2026);
	const midnight = new Date();
	midnight.setHours(0, 0, 0, 0);
	const days = practiceDays(midnight.getTime(), random);
	for (const [dayIndex, day] of days.entries()) {
		const skill = dayIndex / days.length;
		// The side books get read in turns between longer stretches of the main book.
		const sideBook = BOOKS[1 + Math.floor(dayIndex / 18) % (BOOKS.length - 1)]!;
		const sessions = random() < 0.25 ? 2 : 1;
		for (let session = 0; session < sessions; session++) {
			const bookId = session === 1 || random() < 0.3 ? sideBook : MAIN_BOOK;
			const hour = session === 0 ? (random() < 0.6 ? 20 : 7) : 22;
			await typeSession(bookId, readings.get(bookId)!, day + hour * 3_600_000 + random() * 2_400_000, 1500 + Math.floor(random() * 2500), skill, dayIndex * 7 + session);
		}
	}
	const backupBytes = Buffer.from(await (await exportBackup()).arrayBuffer());
	writeFileSync(new URL('seed-backup.zip', OUTPUT), backupBytes);
	const backup = backupBytes.toString('base64');
	console.log(`seeded ${days.length} days, backup ${Math.round(backup.length / 1024)} KiB`);
	const page = await context.newPage();
	page.setDefaultTimeout(60000);
	page.on('console', message => console.log(`browser: ${message.text()}`));
	// The restore stages about 100,000 day records in a scratch database first, so it takes minutes.
	await page.goto(`${base}app/`);
	const importStarted = Date.now();
	await page.evaluate(async (backup) => {
		const storagePath = '/src/store/storage.ts';
		const storage = await import(storagePath) as typeof import('../src/store/storage.ts');
		await storage.importBackup(new Blob([Uint8Array.from(atob(backup), char => char.charCodeAt(0))]), () => true);
	}, backup);
	console.log(`restored in ${Math.round((Date.now() - importStarted) / 1000)} s`);
	await page.close();
	writeFileSync(SEEDED, '');
}

/** Places a screenshot as a rounded window with a soft shadow on a backdrop in the landing palette. */
async function frame(image: Buffer, dark: boolean): Promise<Buffer> {
	const { width, height } = await sharp(image).metadata();
	const padding = 64 * SCALE;
	const radius = 12 * SCALE;
	const canvas = { width: width + 2 * padding, height: height + 2 * padding };
	const [from, to] = dark ? ['#33261d', '#120e0c'] : ['#f1dcc4', '#e6c9a8'];
	const backdrop = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
	const shadow = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}"><rect x="${padding}" y="${padding + 12 * SCALE}" width="${width}" height="${height}" rx="${radius}" fill="#2b1b12" fill-opacity="${dark ? 0.6 : 0.28}"/></svg>`)).blur(18 * SCALE).png().toBuffer();
	const window = await sharp(image).composite([
		{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${radius}"/></svg>`), blend: 'dest-in' },
		{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${radius}" fill="none" stroke="#000" stroke-opacity="0.12"/></svg>`) },
	]).png().toBuffer();
	return sharp(Buffer.from(backdrop)).composite([{ input: shadow }, { input: window, left: padding, top: padding }]).png({ compressionLevel: 9 }).toBuffer();
}

async function save(name: string, image: Buffer, dark = false): Promise<void> {
	writeFileSync(new URL(`raw/${name}.png`, OUTPUT), image);
	writeFileSync(new URL(`${name}.png`, PUBLISHED), await frame(image, dark));
	console.log(`wiki/screenshots/${name}.png`);
}

async function settle(page: Page): Promise<void> {
	await page.waitForLoadState('networkidle');
	await page.evaluate(() => document.fonts.ready.then(() => undefined));
	// A headless profile never gets persistent storage, so its storage notice would show in every shot.
	await page.addStyleTag({ content: '.notice { display: none !important; } *, *::before, *::after { animation: none !important; transition: none !important; }' });
	await page.waitForTimeout(800);
}

async function shoot(context: BrowserContext, base: string): Promise<void> {
	mkdirSync(new URL('raw/', OUTPUT), { recursive: true });
	mkdirSync(PUBLISHED, { recursive: true });
	const page = await context.newPage();
	page.setDefaultTimeout(30000);
	const app = `${base}app/`;
	for (const [name, url, fullPage] of [
		// `?home` stops the landing from sending a returning typist back to the app.
		['landing', `${base}?home`, false], ['home', `${app}#/`, false], ['library', `${app}#/library`, true], // A side book shows done, current and untouched chapters on one page, with an illustrated cover.
		['book', `${app}#/book/lewis-carroll-alices-adventures-in-wonderland`, true],
		['stats', `${app}#/stats`, true],
	] as const) {
		await page.goto(url);
		await settle(page);
		await save(name, await page.screenshot({ fullPage }));
	}

	// A short live session on the chapter in progress shows typed text, slips and the live speed.
	const storagePath = '/src/store/storage.ts';
	await page.goto(app);
	const chapter = await page.evaluate(async ({ storagePath, bookId }) => (await (await import(storagePath) as typeof import('../src/store/storage.ts')).loadLastChapter(bookId)) ?? 1, { storagePath, bookId: MAIN_BOOK });
	const reading = await loadReading(MAIN_BOOK);
	reading.chapter = chapter;
	await openChapter(page, base, MAIN_BOOK, chapter, Date.now());
	reading.offset = await page.evaluate(storedOffset, { bookId: MAIN_BOOK, chapter }) ?? reading.chapters[chapter]!.start;
	await page.evaluate(typeKeys, sessionKeys(reading, 420, 0.6, 99));
	await settle(page);
	await save('typing', await page.screenshot());
	await page.locator('#session-stats').click();
	await page.waitForSelector('.session-dialog[open]');
	await page.waitForTimeout(800);
	await save('session', await page.screenshot());
	await page.keyboard.press('Escape');
	// A finished chapter typed over several days; the current one holds only the short live session.
	await page.goto(`${app}#/stats/lewis-carroll-alices-adventures-in-wonderland/1`);
	await settle(page);
	await save('chapter-stats', await page.screenshot({ fullPage: true }));
	await page.goto(`${app}#/book/${MAIN_BOOK}/${chapter + 1}?settings`);
	await settle(page);
	await save('settings', await page.screenshot());

	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto(`${app}#/book/${MAIN_BOOK}/${chapter + 1}`);
	await settle(page);
	await save('typing-dark', await page.screenshot(), true);
	await page.goto(`${app}#/stats`);
	await settle(page);
	await save('stats-dark', await page.screenshot(), true);
	await page.close();
}

if (process.env['RESEED'] === '1') rmSync(PROFILE, { recursive: true, force: true });
mkdirSync(PROFILE, { recursive: true });
const server = await createServer({ server: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'error' });
try {
	await server.listen();
	const base = server.resolvedUrls!.local[0]!;
	// The app follows the browser language, and Chrome on Linux takes it from the environment, not `--lang`.
	const launch = async (profile: URL, deviceScaleFactor: number) => {
		const context = await chromium.launchPersistentContext(profile.pathname, {
			channel: 'chrome', viewport: VIEWPORT, deviceScaleFactor, reducedMotion: 'reduce',
			env: { ...process.env, LANG: 'en_US.UTF-8', LANGUAGE: 'en', LC_ALL: 'en_US.UTF-8' },
		});
		await context.addInitScript(shiftedClock);
		return context;
	};
	if (!existsSync(SEEDED)) {
		const context = await launch(PROFILE, 1);
		try {
			await seed(context, base);
		}
		finally {
			await context.close();
		}
	}
	assert.ok(existsSync(SEEDED));
	// The shots type a live session; a fresh copy keeps it out of the seeded profile, so every run starts from the same data.
	rmSync(SHOOT_PROFILE, { recursive: true, force: true });
	cpSync(PROFILE, SHOOT_PROFILE, { recursive: true });
	const context = await launch(SHOOT_PROFILE, SCALE);
	try {
		await shoot(context, base);
	}
	finally {
		await context.close();
		rmSync(SHOOT_PROFILE, { recursive: true, force: true });
	}
}
finally {
	await server.close();
}
