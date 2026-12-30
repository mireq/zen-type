import { loadBook as fetchBook, loadRemaps, uploadPrefix } from '../book/books.ts';
import type { PdfView } from './pdf-view.ts';
import { remapOffset } from '../book/remap.ts';
import { type Alternatives, Engine, ENGINE_VERSION, OP } from '../engine/engine.ts';
import { bookHtml, parseBook, type ReaderBook } from '../book/html.ts';
import { databaseEvents, flagsFromRecord, fromRecord, loadChapterOffsets, loadLastChapter, loadProgress, loadSessions, loadStoredPdf, loadTrainingNeeds, localDay, mirrorJson, PROGRESS_CONTEXT_CHARS, PROGRESS_MIRROR_KEY, pruneRawChunks, quotaExceeded, rebuildAggregates, remapProgress, requestPersistence, resetChapter, restartChapterAt, saveFlush, saveLastChapter, saveProgressOnly, SessionClock, skippedState, stateFromMirror, toRecord, WriteBuffer, type ProgressRecord, type SessionHeader } from '../store/storage.ts';
import { MARKER, PAUSE_REASON_BY_MARKER, type PauseMarker } from '../store/rawlog.ts';
import { recordFlush, Recorder } from '../store/recorder.ts';
import { CharStats, speed } from '../store/stats.ts';
import typingMap from '../engine/typing-map.json';
import { type AccentMode, withAccents } from '../engine/accents.ts';
import { InputAdapter } from '../reader/input.ts';
import { announce, createReader } from '../reader/reader.ts';
import { lastMinuteWpm, minuteMs, sessionSummary } from './session.ts';
import { chapterRows, recentCpm, typingTime } from './chapters.ts';
import { KeySound } from '../reader/sound.ts';
import { loadSettings, saveSettings, SETTINGS_STORAGE_KEY, SettingsStore, type SettingsStorage } from '../settings/settings.ts';
import { Ambience } from '../ambience/ambience.ts';
import { mount, unmount } from 'svelte';
import SettingsPanel from './SettingsPanel.svelte';
import SessionDialog from './SessionDialog.svelte';
import SetupDialog from './SetupDialog.svelte';
import { routeHash, type Route } from './router.ts';
import { pickedLayout } from './keyboard.ts';
import { KeyboardGuide } from './keyboard-guide.ts';
import type { Locale } from '../locales/data.js';
import plural from '../locales/plural.js';
// Inlined, not an image, so the logo follows the theme colors.
import logo from '../../presentation/assets/logo.svg?raw';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Missing #app element');
// `main.ts` sets the language before it imports this module.
const locale = document.documentElement.lang as Locale;
// Translations go into this markup unescaped; they come from our own catalogs.
app.innerHTML = `<div class="typing"><header class="wrap typing__bar"><a class="brand typing__brand" href="#/" aria-label="${'Zen-type home'}"><span class="brand__logo" aria-hidden="true">${logo}</span></a><span id="status" role="status">${'Loading book…'}</span>
<div id="live-aids" hidden>
	<span class="tag"><strong id="live-wpm"></strong> ${/* @wc-include */ 'wpm'}</span>
	<span class="tag"><strong id="live-accuracy"></strong> ${/* @wc-include */ 'accuracy'}</span>
	<span class="tag"><strong id="live-errors"></strong> <span id="error-label"></span></span>
</div>
<nav class="typing__menu" aria-label="${/* @wc-include */ 'Menu'}">
<a class="app-bar__link typing__nav-link" href="#/" title="${/* @wc-include */ 'Home'}" aria-label="${/* @wc-include */ 'Home'}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10l9-8 9 8v11h-7v-7h-4v7H3z"/></svg></a>
<a class="app-bar__link typing__nav-link" href="#/library" title="${/* @wc-include */ 'Books'}" aria-label="${/* @wc-include */ 'Books'}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v16M7 4v16M11 6v14M15 5l5 15"/></svg></a>
<a class="app-bar__link typing__nav-link" id="chapters-link" href="#/library" title="${/* @wc-include */ 'Chapters'}" aria-label="${/* @wc-include */ 'Chapters'}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11"/></svg></a>
<button class="app-bar__link" id="session-stats" type="button" title="${'Session statistics'}" aria-label="${'Session statistics'}" aria-haspopup="dialog"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l5-6 4 3 5-7 4 4"/></svg></button>
<button class="app-bar__link" id="settings-toggle" title="${/* @wc-include */ 'Settings'}" aria-label="${/* @wc-include */ 'Settings'}" type="button" aria-expanded="false" aria-controls="settings"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>
<button class="app-bar__link" id="more-toggle" popovertarget="more-menu" title="${/* @wc-include */ 'More'}" aria-label="${/* @wc-include */ 'More'}" type="button"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/></svg></button>
<div id="more-menu" popover><a class="more-menu__nav" href="#/">${/* @wc-include */ 'Home'}</a><a class="more-menu__nav" href="#/library">${/* @wc-include */ 'Books'}</a><a class="more-menu__nav" id="chapters-menu-link" href="#/library">${/* @wc-include */ 'Chapters'}</a><button type="button" id="start-over">${'Start chapter over'}</button></div>
<button class="app-bar__link" id="fullscreen-toggle" type="button" aria-pressed="false" aria-label="${/* @wc-include */ 'Fullscreen'}" title="${/* @wc-include */ 'Fullscreen'}" hidden><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
<button class="app-bar__link account-toggle" id="account-toggle" type="button" aria-haspopup="dialog" hidden></button></nav></header>
<main class="typing__page"><h1 class="visually-hidden" id="typing-heading">${/* @wc-include */ 'Typing'}</h1><p id="readonly" hidden>${'This book is open for typing in another tab.'} <button id="takeover" type="button">${'Continue here'}</button></p><p id="outdated" hidden>${'Zen-type was updated in another tab.'} <button id="reload" type="button">${/* @wc-include */ 'Reload'}</button></p>
<section id="pdf-view" class="pdf-view" aria-hidden="true" hidden></section>
<div id="pdf-handle" class="pdf-view__handle" role="separator" aria-orientation="horizontal" aria-label="${'PDF page size'}" aria-valuemin="0" aria-valuemax="80" tabindex="0" title="${'Drag to resize or collapse the PDF page'}" hidden></div>
<article class="book-page"><header class="book-page__head">
<div id="book-position" hidden><span id="chapter-name"></span><span id="page-number"></span></div>
</header>
<div class="book-page__body"><div id="reader" aria-label="${'Book text'}"><div id="text"></div><div id="overlay" aria-hidden="true"><span id="caret"></span></div><textarea id="input" aria-label="${'Type the book text'}" aria-describedby="typing-keys" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="next"></textarea></div></div>
<p id="capslock" class="hint" role="status" hidden>${'Caps Lock is on.'}</p>
<p id="announcer" class="visually-hidden" role="status"></p>
<p id="typing-keys" class="visually-hidden">${'F2 reads the text ahead of the cursor. Escape opens the menu.'}</p>
<div id="keyboard-guide" class="keyboard-guide" aria-hidden="true" hidden></div>
<footer class="book-page__foot">
<span class="meter" aria-hidden="true"><span class="meter__fill" id="chapter-meter"></span></span>
<button id="previous-page" aria-label="${'Previous page'}" disabled>‹</button>
<button id="chapter-number" aria-haspopup="dialog" title="${'Table of contents and page navigation'}" disabled></button><span id="chapter-progress"></span><span id="time-left" title="${'Typing time left in the chapter and the book at your recent pace'}" hidden><span id="chapter-time-left"></span><span class="time-left__label"> ${/* @wc-include */ 'chapter'}</span><span class="time-left__book"> · <span id="book-time-left"></span> ${/* @wc-include */ 'book'}</span></span>
<button id="return-to-caret" hidden>${'Back to typing'}</button>
<button id="start-here" aria-haspopup="dialog" hidden>${'Start typing here'}</button>
<button id="next-page" aria-label="${'Next page'}" disabled>›</button>
<p class="hint">${'Click the text to type. Press Enter at the end of each paragraph.'}</p>
</footer></article></main>
<dialog id="navigation" aria-labelledby="navigation-title">
<header><div class="running-head"><span id="navigation-book"></span></div>
<h2 id="navigation-title">${'Table of contents'}</h2><button id="close-navigation" aria-label="${'Close navigation'}">✕</button></header>
<div class="chapter-picker"><div class="navigation-select"><select id="contents" aria-label="${/* @wc-include */ 'Chapter'}"></select></div><button id="open-chapter">${/* @wc-include */ 'Open'}</button></div>
<div class="chapter-actions"><button id="previous-chapter" aria-label="${'Previous chapter'}">${/* @wc-include */ '‹ Previous'}</button><button id="next-chapter" aria-label="${'Next chapter'}">${'Next ›'}</button></div>
<form><div class="navigation-select"><select id="unit" aria-label="${'Go to'}"><option value="page">${/* @wc-include */ 'Page'}</option><option value="percent">${/* @wc-include */ 'Percent'}</option></select></div>
<input id="destination" aria-label="${/* @wc-include */ 'Destination'}" aria-describedby="page-total" type="number" min="1" required>
<span id="page-total" role="status"></span><button value="accept">${/* @wc-include */ 'Go'}</button></form>
</dialog>
<dialog id="start-over-confirm" aria-labelledby="start-over-title" aria-describedby="start-over-text">
<h2 id="start-over-title">${'Start chapter over?'}</h2>
<p id="start-over-text">${'Your position goes back to the chapter start, and chapter statistics count only new typing. Typing statistics keep every session.'}</p>
<form method="dialog"><button value="cancel" autofocus>${/* @wc-include */ 'Cancel'}</button><button value="accept">${'Start over'}</button></form>
</dialog>
<dialog id="start-here-confirm" aria-labelledby="start-here-title" aria-describedby="start-here-text">
<h2 id="start-here-title">${'Start typing here?'}</h2>
<p id="start-here-text"></p>
<form method="dialog"><button value="cancel" autofocus>${/* @wc-include */ 'Cancel'}</button><button value="accept">${'Start typing here'}</button></form>
</dialog>
<dialog id="progress-remap" aria-labelledby="progress-remap-title" aria-describedby="progress-remap-text">
<h2 id="progress-remap-title">${'Book text changed'}</h2>
<p id="progress-remap-text"></p>
<form method="dialog"><button value="cancel">${'Start chapter over'}</button><button value="accept" autofocus></button></form>
</dialog></div>`;

const menuBar = document.querySelector<HTMLElement>('.typing__bar')!;
const menuItems = [...menuBar.querySelectorAll<HTMLElement>('.typing__menu > .app-bar__link')];
const focusMenu = () => menuItems.find((item) => item.checkVisibility())?.focus();
const chaptersLinks = document.querySelectorAll<HTMLAnchorElement>('#chapters-link, #chapters-menu-link');
/** Window event that opens the session popup in the shell; `detail` is a session id, or undefined for the newest session. */
export const SESSION_STATS_EVENT = 'zen-type:session-stats';
// The stats page reads on mount, before the route change blurs the input and saves, so save on click first.
// The popup reads at once, so the flush transaction opens first.
document.querySelector('#session-stats')!.addEventListener('click', () => {
	save();
	dispatchEvent(new CustomEvent(SESSION_STATS_EVENT, { detail: sessions.current?.sessionId }));
});
export const ACCOUNT_DIALOG_EVENT = 'zen-type:account-dialog';
const accountToggle = document.querySelector<HTMLButtonElement>('#account-toggle')!;
accountToggle.addEventListener('click', () => dispatchEvent(new Event(ACCOUNT_DIALOG_EVENT)));
const personIcon = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';

export function showAccount(name: string, syncPaused: boolean): void {
	const words = name.split(/[\s@]+/).filter(Boolean);
	const letters = words.length > 1 && !name.includes('@') ? [words[0]!, words.at(-1)!] : words.slice(0, 1);
	const initials = letters.map(word => Array.from(word)[0]!.toLocaleUpperCase(locale)).join('');
	accountToggle.hidden = false;
	accountToggle.classList.toggle('account-toggle--paused', syncPaused);
	if (initials) {
		accountToggle.innerHTML = `<span class="account-toggle__initials" aria-hidden="true"></span>`;
		accountToggle.firstElementChild!.textContent = initials;
	}
	else accountToggle.innerHTML = personIcon;
	const label = name ? name + (syncPaused ? ' · ' + 'Sync paused' : '') : 'Log in';
	accountToggle.title = label;
	accountToggle.setAttribute('aria-label', label);
}
const settingsToggle = document.querySelector<HTMLButtonElement>('#settings-toggle')!;
const status = document.querySelector<HTMLElement>('#status')!;
const bookTitle = document.createElement('span');
bookTitle.id = 'book-title';
const typingHeading = document.querySelector<HTMLElement>('#typing-heading')!;
const bookPosition = document.querySelector<HTMLElement>('#book-position')!;
const chapterName = document.querySelector<HTMLElement>('#chapter-name')!;
const pageNumber = document.querySelector<HTMLElement>('#page-number')!;
const sessionLine = document.querySelector<HTMLElement>('.session-line')!;
const chapterNumber = document.querySelector<HTMLButtonElement>('#chapter-number')!;
const previousPage = document.querySelector<HTMLButtonElement>('#previous-page')!;
const nextPage = document.querySelector<HTMLButtonElement>('#next-page')!;
const returnToCaret = document.querySelector<HTMLButtonElement>('#return-to-caret')!;
const pdfPane = document.querySelector<HTMLElement>('#pdf-view')!;
const pdfHandle = document.querySelector<HTMLElement>('#pdf-handle')!;
const typingHint = document.querySelector<HTMLElement>('.book-page__foot .hint')!;
const startHere = document.querySelector<HTMLButtonElement>('#start-here')!;
const navigation = document.querySelector<HTMLDialogElement>('#navigation')!;
const contents = document.querySelector<HTMLSelectElement>('#contents')!;
const previousChapter = document.querySelector<HTMLButtonElement>('#previous-chapter')!;
const nextChapter = document.querySelector<HTMLButtonElement>('#next-chapter')!;
const unit = document.querySelector<HTMLSelectElement>('#unit')!;
const destination = document.querySelector<HTMLInputElement>('#destination')!;
const pageTotal = document.querySelector<HTMLElement>('#page-total')!;
const go = navigation.querySelector<HTMLButtonElement>('button[value="accept"]')!;
const readonlyNotice = document.querySelector<HTMLElement>('#readonly')!;
const takeover = document.querySelector<HTMLButtonElement>('#takeover')!;
const outdatedNotice = document.querySelector<HTMLElement>('#outdated')!;
// Hoisted functions do not see the null check on `app`; this copy keeps its narrowed type.
const typingPage = app;
let typingShown = false;
// Chapter shown in reader mode (U11); the engine stays on the typing chapter, so reading never moves progress.
let readChapter: number | undefined;
// A drill (U12.5) types a practice text: no progress, sessions or statistics are saved.
let drilling = false;
let pendingDrill: ReaderBook | undefined;
let outdated = false;
let book: ReaderBook;
let bookId = '';
let chapterIndex = 0;
let engine: Engine;
let loadVersion = 0;
let openVersion = 0;
// Epoch milliseconds keep key times ordered across reloads.
let lastTime = 0;
// Strictly increasing, so an op's `t` names exactly one keystroke (recorder); coarse browser timers repeat values.
const now = (): number => (lastTime = Math.max(performance.timeOrigin + performance.now(), lastTime + 0.001));
const inputAdapter = new InputAdapter(now);
const keySound = new KeySound();
let previewBeat = false;
// Reading `localStorage` throws when the browser blocks site storage; settings then live for this page load only.
let settingsStorage: SettingsStorage = { getItem: () => null, setItem: () => {} };
let setupPending = true;
try {
	setupPending = localStorage.getItem(SETTINGS_STORAGE_KEY) === null;
	settingsStorage = localStorage;
}
catch (error) {
	console.error(error);
}
const initialSettings = loadSettings(settingsStorage);
const settings = new SettingsStore(document.documentElement, initialSettings);
// The panel takes focus back to typing when it closes; a metronome choice plays the beat even while paused.
const settingsPanel = mount(SettingsPanel, {
	target: typingPage.querySelector('.typing')!,
	anchor: typingPage.querySelector('.typing__page')!,
	props: {
		settings,
		onclose: () => {
			showSettings(false);
			input.focus();
		},
		onbeat: (beat: boolean) => {
			previewBeat = beat;
			updateLiveAids();
		},
	},
});
function showSetup(): void {
	const setup = mount(SetupDialog, { target: typingPage, props: { settings, onclose: () => void unmount(setup) } });
}
settings.subscribe((values) => {
	bookPosition.hidden = !values.showPosition;
	inputAdapter.allowRepeat = values.allowRepeat;
	inputAdapter.allowWordDelete = values.allowWordDelete;
	keySound.enabled = values.keySound;
});
const ambience = new Ambience(document.documentElement, typingPage.querySelector('.typing')!);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
// A hidden typing screen stops its scene, so no frames are drawn behind the library or statistics.
function showAmbience(): void {
	const { ambience: name, ambienceAnimation, motion } = settings.values;
	void ambience.show(typingShown ? name : 'none', ambienceAnimation && (motion === 'allow' || (motion === 'system' && !reducedMotion.matches)));
}
settings.subscribe(showAmbience);
reducedMotion.addEventListener('change', showAmbience);
// Stand-ins, accents and keyboard switch live; keys already typed keep their verdicts. Recompile only on a real change.
const NO_ALTERNATIVES: Alternatives = {};
let alternatives: Alternatives = typingMap;
let alternativesChoice = '';
settings.subscribe((values) => {
	const choice = `${values.allowStandIns} ${values.accents} ${values.keyboard}`;
	if (choice === alternativesChoice) return;
	alternativesChoice = choice;
	alternatives = withAccents(values.allowStandIns ? typingMap : NO_ALTERNATIVES, values.accents as AccentMode, values.keyboard === 'app' ? locale : values.keyboard);
	engine?.setAlternatives(alternatives);
});
settings.subscribe(values => {
	if (setupPending && values === initialSettings) return;
	setupPending = false;
	saveSettings(settingsStorage, values);
});
const progressRemap = document.querySelector<HTMLDialogElement>('#progress-remap')!;
// Fires only in other tabs; their re-save writes the same JSON, which fires no further event.
addEventListener('storage', (event) => {
	// `key` is null after `localStorage.clear()`.
	if (event.key === SETTINGS_STORAGE_KEY || event.key === null) settings.replaceAll(loadSettings(settingsStorage));
});

// A cold training score takes about 90 ms on a long history; compute it once the page is idle, so the first stats open finds it cached (S8.2).
const warmTraining = () => void loadTrainingNeeds().catch(console.error);
if (typeof requestIdleCallback === 'function') requestIdleCallback(warmTraining, { timeout: 5000 });
else setTimeout(warmTraining, 1000);

const sessions = new SessionClock();
function checkPersistence(): void {
	if (!input.readOnly && document.visibilityState === 'visible') void requestPersistence().catch(console.error);
}
let recorder: Recorder | undefined;
const charStats = new CharStats();
let latestProgress: ProgressRecord;
let saveWarning = '';
// Input always starts a session first, so a non-empty batch has a session and a recorder.
const buffer = new WriteBuffer(
	(batch) => {
		const session = sessions.current!;
		const flushed = recordFlush(batch, recorder!, charStats, session);
		const state = engine.state();
		const offset = engine.cursor();
		const position = { offset, context: book.text.slice(offset, offset + PROGRESS_CONTEXT_CHARS), updatedAt: now(), sessionId: session.sessionId };
		loadedProgressTime = position.updatedAt;
		const record = toRecord(bookId, chapterIndex, book.textHash, state, charStats.flags(state.start, state.end), position);
		latestProgress = record;
		// Synchronous, so it survives a page close that cuts the IndexedDB write short.
		try {
			// A pause alone must not supersede saved typing if unload cuts its transaction short.
			if (batch.ops.length || batch.keys.some(event => !PAUSE_REASON_BY_MARKER.has(event.key))) {
				databaseEvents.dispatchEvent(new CustomEvent('typing-progress', { detail: record }));
				localStorage.setItem(PROGRESS_MIRROR_KEY, mirrorJson(record));
			}
		}
		catch (error) {
			console.error(error);
		}
		// The clock adds active time to `session` meanwhile, so take only the flush counts.
		const { errorsByType, matchedChars, latencyHistogram, series } = flushed.session;
		Object.assign(session, { errorsByType, matchedChars, latencyHistogram, series });
		const header = structuredClone(flushed.session);
		const day = localDay(position.updatedAt);
		const paused = offset === state.end || batch.keys.some(event => PAUSE_REASON_BY_MARKER.has(event.key));
		return () => saveFlush(record, header, flushed.chunk, flushed.stats, day)
			.then(chapter => {
				if (record === latestProgress && saveWarning && status.textContent === saveWarning) {
					status.replaceChildren(bookTitle);
					saveWarning = '';
				}
				if (chapterReport && chapter.bookId === bookId && chapter.chapter === chapterIndex && offset === state.end) chapterReport.saved.resolve();
				if (paused) {
					checkPersistence();
					// Scoring every unit takes about 90 ms on a long history; do it while the reader pauses, so the stats page finds it cached (S8.2).
					loadTrainingNeeds().catch(console.error);
				}
				tabs.postMessage({ type: 'progress', bookId: record.bookId, chapter: record.chapter } satisfies TabMessage);
			});
	},
	async (error) => {
		saveWarning = `Could not save progress: ${String(error)}`;
		if (quotaExceeded(error)) {
			try {
				await saveProgressOnly(latestProgress);
				saveWarning = 'Storage full. Progress saved. Free space to save statistics.';
			}
			catch (failure) {
				saveWarning = `Could not save progress: ${String(failure)}`;
			}
		}
		status.textContent = saveWarning;
		chapterReport?.saved.reject(new Error(saveWarning));
	},
);
const save = (): void => buffer.flush();
const SYNC_IDLE_MS = 500;
const SYNC_INTERVAL_MS = 5000;
let syncIdle: number | undefined;
let syncInterval: number | undefined;

export function setTypingSync(enabled: boolean): void {
	clearInterval(syncInterval);
	clearTimeout(syncIdle);
	syncInterval = enabled ? window.setInterval(save, SYNC_INTERVAL_MS) : undefined;
}
const reader = createReader({ inputAdapter, focusMenu, isShown: () => typingShown, isReading: () => readChapter !== undefined, touchSession, onBatch: recordInput, onCorrectKey: () => keySound.play(), readAhead: () => settings.values.readAhead, onPaginationChange: updatePagination, onPageChange: updatePageButtons,
	loadOps: async index => {
		const source = book.chapters[index]!;
		return fromRecord(await loadProgress(bookId, index), book.textHash, source.start, source.end)?.ops;
	} });
const { input } = reader;
// Font settings move the text; the caret and error marks follow it.
settings.subscribe(reader.refreshLayout);

let totalPages: number | undefined;
function updatePosition(): void {
	if (bookPosition.hidden) return;
	const title = (reader.previewChapter ?? book.chapters[chapterIndex]!).title;
	const page = totalPages ? `Page ${reader.currentPage()} of ${totalPages}` : 'Counting pages…';
	if (chapterName.textContent !== title) {
		chapterName.textContent = title;
		chapterName.title = title;
	}
	if (pageNumber.textContent !== page) pageNumber.textContent = page;
}

function updatePageButtons(): void {
	updatePosition();
	const source = reader.previewChapter ?? book.chapters[chapterIndex];
	const first = source === book.chapters[0];
	const last = source === book.chapters.at(-1);
	const page = first || last ? reader.pagination() : null;
	const atStart = first && (!page || page.index === 0);
	const atEnd = last && (!page || page.index === page.starts.length - 1);
	if (previousPage.disabled !== atStart) previousPage.disabled = atStart;
	if (nextPage.disabled !== atEnd) nextPage.disabled = atEnd;
}

function updateNavigation(): void {
	const index = reader.previewChapter ? book.chapters.indexOf(reader.previewChapter) : chapterIndex;
	chapterNumber.textContent = `Chapter ${index + 1} of ${book.chapters.length}`;
	returnToCaret.hidden = !reader.previewChapter;
	startHere.hidden = readChapter === undefined || !reader.previewChapter;
	// A reload reopens the chapter being read, not the one reader mode started on.
	if (readChapter !== undefined && reader.previewChapter && readChapter !== index) {
		readChapter = index;
		history.replaceState(null, '', routeHash({ screen: 'typing', bookId, chapter: index, read: true }));
	}
}

function startReading(index: number): void {
	readChapter = index;
	typingHint.hidden = true;
	updateLiveAids();
	input.blur();
	reader.browse(book.chapters[index] ?? book.chapters[chapterIndex]!);
	updateNavigation();
}

previousPage.onclick = () => { reader.turnPage(-1); updateNavigation(); };
nextPage.onclick = () => { reader.turnPage(1); updateNavigation(); };
returnToCaret.onclick = () => input.focus({ preventScroll: true });
// Touch reader (U14.4): touch has no hover or page keys, so swipes turn pages and a tap starts typing.
const SWIPE_MIN_PX = 48;
const writingArea = document.querySelector<HTMLElement>('.book-page__body')!;
let swipeStart: PointerEvent | undefined;
let swiped = false;
writingArea.addEventListener('pointerdown', event => {
	swiped = false;
	swipeStart = event.pointerType === 'touch' && event.isPrimary && reader.previewChapter ? event : undefined;
});
writingArea.addEventListener('pointercancel', () => { swipeStart = undefined; });
writingArea.addEventListener('pointerup', event => {
	if (!swipeStart || event.pointerId !== swipeStart.pointerId) return;
	const across = event.clientX - swipeStart.clientX;
	const down = event.clientY - swipeStart.clientY;
	swipeStart = undefined;
	if (Math.abs(across) < SWIPE_MIN_PX || Math.abs(across) < 2 * Math.abs(down)) return;
	swiped = true;
	// A disabled button ignores `click()`, so the first and last page stay put.
	(across < 0 ? nextPage : previousPage).click();
});
// The mouse keeps the U11 rule that clicks do not start typing, so text stays selectable.
writingArea.addEventListener('click', event => {
	if (event.pointerType === 'touch' && readChapter !== undefined && !swiped) input.focus({ preventScroll: true });
});
chapterNumber.onclick = () => {
	document.querySelector<HTMLElement>('#navigation-book')!.textContent = book.title;
	contents.replaceChildren(...book.chapters.map((chapter, index) => new Option(`${index + 1}. ${chapter.title}`)));
	contents.selectedIndex = reader.previewChapter ? book.chapters.indexOf(reader.previewChapter) : chapterIndex;
	updateChapterButtons();
	navigation.showModal();
	destination.value = '';
	void updatePagination();
};
document.querySelector<HTMLButtonElement>('#close-navigation')!.onclick = () => navigation.close();
function browseChapter(index: number): void {
	navigation.close();
	reader.browse(book.chapters[index]!);
	updateNavigation();
}
previousChapter.onclick = () => browseChapter(contents.selectedIndex - 1);
nextChapter.onclick = () => browseChapter(contents.selectedIndex + 1);
document.querySelector<HTMLButtonElement>('#open-chapter')!.onclick = () => browseChapter(contents.selectedIndex);
function updateChapterButtons(): void {
	previousChapter.disabled = contents.selectedIndex === 0;
	nextChapter.disabled = contents.selectedIndex === book.chapters.length - 1;
}
contents.onchange = updateChapterButtons;
let countVersion = 0;
async function updatePagination(): Promise<void> {
	if (!engine || !typingShown) return;
	const version = ++countVersion;
	const percent = unit.value === 'percent';
	if (navigation.open) {
		destination.min = percent ? '0' : '1';
		destination.max = percent ? '100' : '';
		destination.step = percent ? 'any' : '1';
		destination.placeholder = '';
		pageTotal.textContent = percent ? '%' : /* @wc-include */ 'of …';
		go.disabled = !percent;
	}
	const active = () => typingShown && version === countVersion && (!bookPosition.hidden || (navigation.open && !percent));
	if (!active()) return;
	totalPages = undefined;
	updatePosition();
	const count = await reader.bookPagination(active);
	if (!count || !active()) return;
	totalPages = count;
	updatePosition();
	if (!navigation.open || percent) return;
	destination.max = String(count);
	destination.placeholder = String(reader.currentPage());
	pageTotal.textContent = /* @wc-include */ `of ${count}`;
	go.disabled = false;
}
unit.onchange = () => {
	destination.value = '';
	void updatePagination();
};
navigation.querySelector('form')!.onsubmit = event => {
	event.preventDefault();
	if (go.disabled) return;
	if (unit.value === 'percent') reader.goToPercent(destination.valueAsNumber);
	else reader.goToPage(destination.valueAsNumber);
	navigation.close();
	updateNavigation();
};

/** Messages on the `zen-type` channel (S2.8); a flush saves progress and stats together, so `progress` covers both. */
type TabMessage = { type: 'progress'; bookId: string; chapter: number } | { type: 'stats-updated' };
const tabs = new BroadcastChannel('zen-type');
tabs.addEventListener('message', (event: MessageEvent<TabMessage>) => {
	const message = event.data;
	if (!engine || (message.type === 'progress' && message.bookId !== bookId)) return;
	// A read-only tab follows the writer; a writer never reopens, which would drop its unsaved keys.
	if (message.type === 'progress' && input.readOnly && message.chapter === chapterIndex) void openChapter(book, bookId, chapterIndex);
});

// Pause markers (S1.4): one pause per typing stretch, so blur and hidden together give one; focus regained after it is written as a resume before the next input.
let typedSincePause = false;
let sessionStartKeys: number | undefined;
let pauseWritten = false;
let resumedAt: number | undefined;
const liveAids = document.querySelector<HTMLElement>('#live-aids')!;
const liveWpm = document.querySelector<HTMLElement>('#live-wpm')!;
const liveAccuracy = document.querySelector<HTMLElement>('#live-accuracy')!;
const liveErrors = document.querySelector<HTMLElement>('#live-errors')!;
const errorLabel = document.querySelector<HTMLElement>('#error-label')!;
const timeLeft = document.querySelector<HTMLElement>('#time-left')!;
const chapterTimeLeft = document.querySelector<HTMLElement>('#chapter-time-left')!;
const bookTimeLeft = document.querySelector<HTMLElement>('#book-time-left')!;
const keyboardGuideElement = document.querySelector<HTMLElement>('#keyboard-guide')!;
const keyboardGuide = new KeyboardGuide(keyboardGuideElement);
// A dead key types nothing until its letter, so only its key event moves the guide to the letter.
document.querySelector('#input')!.addEventListener('keydown', event => {
	if ((event as KeyboardEvent).key === 'Dead') keyboardGuide.advance();
});
const RECENT_PACE_DAYS = 14;
// Time left follows the newest half hour of typing and waits for a minute of it, so a few first keys or old sessions do not set the pace.
const PACE_WINDOW_MS = 30 * 60_000;
const PACE_MINIMUM_MS = 60_000;
let recentSessions: SessionHeader[] = [];
let otherChaptersLeftChars = 0;
const recentMatches: number[] = [];
let recentWpm = 0;
const charactersPerWord = 5;
let attempts = 0;
let errors = 0;
let ghostStart = 0;
let chapterStartMs = 0;
let lastInput = 0;
let pacingTimer: number | undefined;
const pageTitle = document.title;
let typingStateTimer: number | undefined;
let typingNow = false;

// A gap longer than the idle threshold leaves the session's active time, so the title shows the pause with it.
function showTypingState(typing: boolean): void {
	clearTimeout(typingStateTimer);
	typingNow = typing;
	if (typing) typingStateTimer = window.setTimeout(() => showTypingState(false), sessions.idleThreshold - (performance.now() - lastInput));
	showPageTitle();
}

function showPageTitle(): void {
	const mark = readChapter !== undefined ? '' : typingNow ? '● ' : '○ ';
	const title = !typingShown || drilling || !book ? pageTitle : mark + book.title + ' · Zen-type';
	if (document.title !== title) document.title = title;
}

function recordInput(batch: ReturnType<Engine['drain']>): void {
	if (!drilling) buffer.add(batch);
	pdfView?.follow(engine.cursor());
	if (!drilling && syncInterval !== undefined) {
		clearTimeout(syncIdle);
		syncIdle = window.setTimeout(save, SYNC_IDLE_MS);
	}
	// Committed stats lag behind the open alignment. Live feedback uses each key's immediate verdict.
	for (const { verdict } of batch.keys) {
		if (verdict === OP.NONE) continue;
		attempts++;
		if (verdict === OP.MATCH || verdict === OP.ALT) recentMatches.push(sessions.current!.activeMs);
		else errors++;
	}
	recentWpm = lastMinuteWpm(recentMatches, sessions.current!.activeMs);
	updateLiveAids();
	if (drilling) {
		if (engine.cursor() === engine.chapterEnd && batch.keys.some(key => key.verdict !== OP.NONE)) finishDrill();
		return;
	}
	if (engine.cursor() === engine.chapterEnd && !chapterReport && batch.keys.some(key => key.verdict !== OP.NONE)) {
		let saved!: { resolve: () => void; reject: (error: Error) => void };
		// The report reads the chapter's sessions once the flush below has saved the last keys.
		const flushed = new Promise<void>((resolve, reject) => saved = { resolve, reject });
		const chapter = { bookId, index: chapterIndex, saved: flushed, last: !book.chapters[chapterIndex + 1], oncontinue: continueReading };
		chapterReport = { dialog: mount(SessionDialog, { target: typingPage, props: { chapter, onclose: closeChapterReport } }), saved };
		save();
	}
}

/** Chapter end report (U6.18) and the hooks that settle its wait for the last flush. */
let chapterReport: { dialog: ReturnType<typeof mount>; saved: { resolve: () => void; reject: (error: Error) => void } } | undefined;
function closeChapterReport(): void {
	if (!chapterReport) return;
	void unmount(chapterReport.dialog);
	chapterReport = undefined;
}

function continueReading(): void {
	if (book.chapters[chapterIndex + 1]) void openChapter(book, bookId, chapterIndex + 1);
	else location.hash = routeHash({ screen: 'book', bookId });
}

function updateLiveAids(): void {
	const { showLiveStats, showLiveErrors, showTimeLeft, showGhost, showMetronome, metronomeTempo } = settings.values;
	const session = sessions.current;
	const started = session && sessionStartKeys !== undefined;
	liveWpm.parentElement!.hidden = liveAccuracy.parentElement!.hidden = !showLiveStats;
	liveErrors.parentElement!.hidden = !showLiveErrors;
	if (!started) {
		liveWpm.textContent = '0';
		liveAccuracy.textContent = '100%';
		liveErrors.textContent = '0';
		errorLabel.textContent = plural(0, ['error', 'errors'], locale) ?? '';
	} else if (showLiveStats) {
		const matchedChars = attempts - errors;
		const wpm = settings.values.wpmWindow === 'last-minute' ? recentWpm : speed([{ matchedChars, activeMs: session.activeMs }]).wpm;
		const accuracy = attempts ? Math.round(100 * matchedChars / attempts) + '%' : '–';
		liveWpm.textContent = String(Math.round(wpm));
		liveAccuracy.textContent = accuracy;
	}
	if (started && showLiveErrors) {
		liveErrors.textContent = String(errors);
		errorLabel.textContent = plural(errors, ['error', 'errors'], locale) ?? '';
	}
	const chapterLeftChars = engine ? engine.chapterEnd - engine.cursor() : 0;
	// The open session counts live verdicts; its saved header lags until the next flush.
	const current = started && !drilling ? [{ matchedChars: attempts - errors, activeMs: session.activeMs }] : [];
	const cpm = recentCpm([...recentSessions.filter(recent => recent.sessionId !== session?.sessionId), ...current], PACE_WINDOW_MS, PACE_MINIMUM_MS);
	const chapterTime = typingTime(chapterLeftChars, cpm);
	const timeLeftHidden = !showTimeLeft || drilling || readChapter !== undefined || chapterTime === undefined;
	// Any DOM write under `.typing` invalidates its `:has()` rules, so skip unchanged writes.
	if (timeLeft.hidden !== timeLeftHidden) timeLeft.hidden = timeLeftHidden;
	if (!timeLeftHidden) {
		const bookTime = typingTime(chapterLeftChars + otherChaptersLeftChars, cpm)!;
		if (chapterTimeLeft.textContent !== chapterTime) chapterTimeLeft.textContent = chapterTime!;
		if (bookTimeLeft.textContent !== bookTime) bookTimeLeft.textContent = bookTime;
	}
	clearTimeout(pacingTimer);
	// Reader mode drops the stats so the header keeps no empty slot for them.
	liveAids.hidden = readChapter !== undefined || (!showLiveStats && !showLiveErrors);
	liveAids.style.visibility = started ? '' : 'hidden';
	showTypingState(Boolean(started) && typedSincePause);
	const idleAfter = showGhost || showMetronome ? sessions.idleThreshold : 0;
	function tick(): void {
		const elapsed = performance.now() - lastInput;
		const remaining = idleAfter - elapsed;
		const running = started && typedSincePause && remaining > 0;
		keySound.setMetronome((running || previewBeat) && showMetronome ? metronomeTempo : 0);
		let delay = remaining;
		if (running && showGhost) {
			const active = session!.activeMs - chapterStartMs + elapsed;
			const interval = minuteMs / (settings.values.ghostPace * charactersPerWord);
			reader.positionGhost(ghostStart + Math.floor(active / interval));
			delay = Math.min(delay, interval - active % interval);
		} else reader.positionGhost();
		if (running) pacingTimer = window.setTimeout(tick, Math.ceil(delay));
	}
	tick();
	updateKeyboardGuide();
}

/** Shows the on-screen keyboard with the keys and fingers for the next book char. */
function updateKeyboardGuide(): void {
	const hidden = !settings.values.showKeyboard || readChapter !== undefined || !engine;
	if (keyboardGuideElement.hidden !== hidden) keyboardGuideElement.hidden = hidden;
	if (hidden) return;
	// Read on every call: the stats page can change the pick while this module stays loaded.
	const { language, platform } = pickedLayout(settings.values.keyboard);
	keyboardGuide.setLayout(language, platform);
	const cursor = engine.cursor();
	keyboardGuide.show(cursor < engine.chapterEnd ? engine.text[cursor] : undefined, cursor);
}
settings.subscribe(updateLiveAids);

async function loadTimeLeftBasis(forBook: ReaderBook, forBookId: string, index: number): Promise<void> {
	const now = Date.now();
	const [offsets, recent] = await Promise.all([loadChapterOffsets(forBookId), loadSessions(localDay(now - RECENT_PACE_DAYS * 86_400_000), localDay(now))]);
	if (book !== forBook || chapterIndex !== index) return;
	const { rows } = chapterRows(forBook, offsets, []);
	otherChaptersLeftChars = rows.reduce((sum, row, rowIndex) => rowIndex === index ? sum : sum + (1 - row.progress) * (forBook.chapters[rowIndex]!.end - forBook.chapters[rowIndex]!.start), 0);
	recentSessions = recent;
	updateLiveAids();
}

/** Call before each input; starts a session and its recorder when the input opens one. */
function touchSession(): void {
	previewBeat = false;
	const inputTime = now();
	const previous = sessions.current;
	const header = sessions.input(inputTime, bookId, book.textHash, engine.cursor(), ENGINE_VERSION);
	lastInput = performance.now();
	const phase = keySound.beatPhase(inputTime);
	if (phase !== undefined) sessions.beat(phase);
	if (header) {
		// The pace basis loads only on chapter open, so keep the session that just ended in it; a chapter opened mid-session loaded its older saved header.
		if (previous && !drilling) recentSessions = [...recentSessions.filter(recent => recent.sessionId !== previous.sessionId), { ...previous, matchedChars: attempts - errors }];
		attempts = errors = 0;
		recentMatches.length = 0;
	}
	if (header || sessionStartKeys === undefined) {
		ghostStart = engine.cursor();
		chapterStartMs = sessions.current!.activeMs;
		const { keys, open } = engine.state();
		sessionStartKeys = keys.code.length + open.code.length;
	}
	if (!typedSincePause) sessionLine.textContent = '';
	if (header) recorder = new Recorder(header);
	// A new session starts at its first key; a resume before it would shift its replayed key times.
	else if (resumedAt !== undefined && !drilling) buffer.add({ ops: [], keys: [{ t: resumedAt, key: MARKER.RESUME, pos: engine.cursor(), verdict: OP.NONE }] });
	typedSincePause = true;
	pauseWritten = false;
	resumedAt = undefined;
}

/** Only the tab holding the writer lock types and saves; other tabs are read-only. */
function setWriter(value: boolean): void {
	// A tab that lost the lock saves its pending progress once before going read-only.
	if (!value) save();
	// An outdated tab runs the old schema and stays read-only until reloaded.
	input.readOnly = !value || outdated;
	readonlyNotice.hidden = value || outdated;
	if (value) {
		checkPersistence();
		void pruneRawChunks().catch(console.error);
	}
}

/** Requests the writer lock and holds it until the page closes or another tab steals it; resolves whether this tab got it. */
function claimWriter(steal: boolean): Promise<boolean> {
	return new Promise((resolve) => {
		navigator.locks.request('zen-type-writer', steal ? { steal } : { ifAvailable: true }, (lock) => {
			resolve(lock !== null);
			return lock && new Promise(() => {});
		}).catch(() => {
			// The held request rejects with AbortError when another tab steals the lock.
			setWriter(false);
		});
	});
}

/** Opens book `id` at `chapter`; a chapter the book lacks opens the first one. */
async function loadBook(id: string, chapter: number | undefined): Promise<void> {
	const version = ++loadVersion;
	status.textContent = 'Loading book…';
	try {
		const loaded = await fetchBook(id);
		chapter ??= await loadLastChapter(id) ?? 0;
		if (version !== loadVersion) return;
		for (const link of chaptersLinks) link.href = routeHash({ screen: 'book', bookId: id });
		await openChapter(loaded, id, loaded.chapters[chapter] ? chapter : 0);
	}
	catch (error) {
		if (version === loadVersion) status.textContent = `Could not load book: ${String(error)}`;
	}
}

let pdfView: PdfView | undefined;
let pdfViewText = '';

/** Opens the PDF page pane for PDF uploads whose page map fits the current text (U18), and moves it to the caret. */
async function showPdfView(): Promise<void> {
	const key = `${bookId}\n${book.textHash}`;
	if (key !== pdfViewText) {
		pdfViewText = key;
		pdfView?.close();
		pdfView = undefined;
		if (!bookId.startsWith(uploadPrefix)) return;
		try {
			const pdf = await loadStoredPdf(bookId);
			// A map of another text would point at the wrong glyphs.
			if (!pdf || pdf.textHash !== book.textHash || key !== pdfViewText) return;
			const view = await (await import('./pdf-view.ts')).openPdfView(pdfPane, pdfHandle, pdf, book.text);
			if (key !== pdfViewText) return view.close();
			pdfView = view;
		}
		catch (error) {
			// The text stays typeable without the page view.
			console.error(error);
			return;
		}
	}
	pdfView?.follow(engine.cursor());
}

async function openChapter(next: ReaderBook, nextId: string, index: number, syncing = false): Promise<void> {
	const version = syncing ? openVersion : ++openVersion;
	const chapter = next.chapters[index]!;
	let record: ProgressRecord | undefined;
	try {
		record = await loadProgress(nextId, index);
	}
	catch (error) {
		// Opening fresh here would overwrite the saved progress on the next save.
		if (version === openVersion) {
			status.textContent = `Could not load progress: ${String(error)}`;
			// The status line shows the error once the report is gone.
			closeChapterReport();
		}
		return;
	}
	if (version !== openVersion) return;
	if (syncing && (!typingShown || !canSync() || book !== next || chapterIndex !== index || !record || (record.updatedAt ?? 0) <= loadedProgressTime)) return;
	const sameText = record?.textHash === next.textHash;
	const chained = record && !sameText && Number.isInteger(record.offset) ? remapOffset(await loadRemaps(nextId), record.textHash, next.textHash, record.offset!) : undefined;
	if (version !== openVersion) return;
	let remap = record && !sameText ? remapProgress(record, next.text, chapter.start, chapter.end, chained) : null;
	if (remap && !remap.exact) {
		// Asked before any state changes, so no flush runs for a half-switched chapter meanwhile.
		const share = Math.round(100 * (remap.offset - chapter.start) / Math.max(chapter.end - chapter.start, 1));
		progressRemap.querySelector('#progress-remap-text')!.textContent = `The saved position in “${chapter.title}” was not found in the updated text. Resume at the paragraph near ${share}% of the chapter, or start it over?`;
		progressRemap.querySelector('button[value="accept"]')!.textContent = `Resume near ${share}%`;
		// Escape closes without a button value and keeps the estimate, so progress never resets unasked.
		progressRemap.returnValue = '';
		progressRemap.showModal();
		await new Promise(resolve => progressRemap.addEventListener('close', resolve, { once: true }));
		if (version !== openVersion) return;
		if (progressRemap.returnValue === 'cancel') remap = null;
	}
	loadedProgressTime = record?.updatedAt ?? 0;
	closeChapterReport();
	save();
	// A new chapter starts a new session, so the chapter report finds every session typed in it.
	if (next !== book || index !== chapterIndex) sessions.current = undefined;
	// A marker after a book change would land in the old book's session at an offset of the new book.
	typedSincePause = false;
	sessionStartKeys = undefined;
	updateLiveAids();
	sessionLine.textContent = '';
	pauseWritten = false;
	book = next;
	bookId = nextId;
	chapterIndex = index;
	drilling = false;
	void loadTimeLeftBasis(next, nextId, index).catch(console.error);
	showBookControls(true);
	localStorage.setItem('zen-type:book', bookId);
	// replaceState fires no hashchange, so the shell does not route again.
	if (typingShown) {
		const hash = routeHash({ screen: 'typing', bookId, chapter: chapterIndex });
		history.replaceState(null, '', readChapter === undefined ? hash : routeHash({ screen: 'typing', bookId, chapter: readChapter, read: true }));
		// The landing page reads this to send a returning typist back here.
		localStorage.setItem('zen-type:resume', hash);
	}
	// Only the writer tab stores; losing this only reopens another chapter, so a failed write is just logged.
	if (!input.readOnly && !syncing) saveLastChapter(bookId, chapterIndex).catch(console.error);
	let mirror = null;
	try {
		mirror = localStorage.getItem(PROGRESS_MIRROR_KEY);
	}
	catch (error) {
		console.error(error);
	}
	const state = remap ? skippedState(chapter.start, chapter.end, remap.offset) : stateFromMirror(mirror, record, bookId, chapterIndex, book.textHash, chapter.start, chapter.end) ?? fromRecord(record, book.textHash, chapter.start, chapter.end);
	try {
		engine = new Engine(book.text, { chapter: [chapter.start, chapter.end], alternatives, ...(state && { state }) });
	}
	catch {
		// Saved state the engine rejects starts the chapter fresh; the next save replaces it.
		engine = new Engine(book.text, { chapter: [chapter.start, chapter.end], alternatives });
	}
	// A fresh engine emits no retype, so flags saved with a rejected state do no harm.
	// Flags of another text sit at the wrong positions.
	charStats.restoreFlags(chapter.start, flagsFromRecord(sameText ? record : undefined, chapter.start, chapter.end));
	bookTitle.textContent = `${book.title} · ${book.author}`;
	bookTitle.title = bookTitle.textContent;
	showPageTitle();
	typingHeading.textContent = book.title;
	status.replaceChildren(bookTitle);
	// The chapter text starts with its own heading, so the title shows only in the foot.
	reader.openChapter(chapter, engine, book.chapters);
	void showPdfView();
	chapterNumber.disabled = false;
	updateNavigation();
	if (readChapter !== undefined) startReading(readChapter);
	else input.focus({ preventScroll: true });
}

const sessionStatsButton = document.querySelector<HTMLButtonElement>('#session-stats')!;
const moreToggle = document.querySelector<HTMLButtonElement>('#more-toggle')!;
// A drill saves no session and has no chapter to start over.
function showBookControls(shown: boolean): void {
	sessionStatsButton.hidden = moreToggle.hidden = !shown;
}

/** Opens a practice text on the typing screen; it stays in memory until a book opens or the page reloads. */
export async function startDrill(source: { title: string; author: string; language: string }, text: string): Promise<void> {
	pendingDrill = await parseBook(bookHtml({ ...source, text, textHash: '', chapters: [{ title: source.title, start: 0, end: text.length }], splits: [], marks: [] }));
	location.hash = routeHash({ screen: 'drill' });
}

function openDrill(next: ReaderBook): void {
	// A book still loading or opening would replace the drill.
	++openVersion;
	++loadVersion;
	closeChapterReport();
	// Saves the book's pending keys while `engine` and `bookId` still belong to it.
	save();
	sessions.current = undefined;
	typedSincePause = false;
	sessionStartKeys = undefined;
	pauseWritten = false;
	sessionLine.textContent = '';
	book = next;
	// No book has an empty id, so the next book route loads its book again.
	bookId = '';
	chapterIndex = 0;
	drilling = true;
	showBookControls(false);
	engine = new Engine(book.text, { chapter: [0, book.text.length], alternatives });
	updateLiveAids();
	bookTitle.textContent = `${book.title} · ${book.author}`;
	bookTitle.title = bookTitle.textContent;
	showPageTitle();
	typingHeading.textContent = book.title;
	status.replaceChildren(bookTitle);
	reader.openChapter(book.chapters[0]!, engine, book.chapters);
	void showPdfView();
	chapterNumber.disabled = true;
	updateNavigation();
	input.focus({ preventScroll: true });
}

function finishDrill(): void {
	const matchedChars = attempts - errors;
	const wpm = Math.round(speed([{ matchedChars, activeMs: sessions.current!.activeMs }]).wpm);
	const accuracy = attempts ? Math.round(100 * matchedChars / attempts) : 100;
	const back = document.createElement('a');
	back.href = routeHash({ screen: 'stats' });
	back.textContent = 'Back to statistics';
	status.replaceChildren(`Practice done: ${wpm} WPM, ${accuracy}% accuracy.`, ' ', back);
	input.blur();
}

input.addEventListener('focus', () => {
	if (setupPending && !input.readOnly) {
		setupPending = false;
		if (settingsStorage.getItem(SETTINGS_STORAGE_KEY) !== null) settings.replaceAll(loadSettings(settingsStorage));
		else {
			saveSettings(settingsStorage, settings.values);
			if (!settingsPanel.isOpen()) showSetup();
		}
	}
	if (readChapter !== undefined) {
		readChapter = undefined;
		typingHint.hidden = false;
		updateLiveAids();
		history.replaceState(null, '', routeHash({ screen: 'typing', bookId, chapter: chapterIndex }));
	}
	if (!returnToCaret.hidden) updateNavigation();
	sessionLine.textContent = '';
	if (pauseWritten) {
		resumedAt = now();
		announce('Typing resumed.');
	}
});
input.addEventListener('blur', () => {
	pause(MARKER.PAUSE_BLUR);
});
// Escape in the menu goes back to typing, so the key toggles between text and menu.
menuBar.addEventListener('keydown', (event) => { if (event.key === 'Escape') input.focus(); });
// The panel is not modal: the book stays visible and takes each change live (U6.6).
function showSettings(shown: boolean): void {
	settingsPanel.show(shown);
	settingsToggle.setAttribute('aria-expanded', String(shown));
}
settingsToggle.addEventListener('click', () => showSettings(settingsToggle.getAttribute('aria-expanded') !== 'true'));
const fullscreenToggle = document.querySelector<HTMLButtonElement>('#fullscreen-toggle')!;
// iPhone Safari has no Fullscreen API for pages, so the button stays hidden there.
// The installed app already has its own window without browser bars.
fullscreenToggle.hidden = !document.fullscreenEnabled || matchMedia('(display-mode: standalone)').matches;
fullscreenToggle.addEventListener('click', async () => {
	try {
		if (document.fullscreenElement) await document.exitFullscreen();
		else await document.documentElement.requestFullscreen();
	} catch {
		// Refused by the browser or a permissions policy: the page stays as it was.
	}
	input.focus();
});
// Esc or F11 also leave fullscreen, so the button follows the document, not its own clicks.
document.addEventListener('fullscreenchange', () => {
	fullscreenToggle.setAttribute('aria-pressed', String(document.fullscreenElement !== null));
});

/** Focus loss pauses the session; the next input resumes it. */
function pause(reason: PauseMarker): void {
	previewBeat = false;
	sessions.pause();
	const startKeys = typedSincePause ? sessionStartKeys : undefined;
	// The marker sits after the keys before the pause, so stats and replay exclude the next latency.
	if (typedSincePause && !drilling) {
		buffer.add({ ops: [], keys: [{ t: now(), key: reason, pos: engine.cursor(), verdict: OP.NONE }] });
		pauseWritten = true;
	}
	typedSincePause = false;
	resumedAt = undefined;
	updateLiveAids();
	save();
	if (startKeys !== undefined && !drilling) sessionLine.textContent = sessionSummary(engine.state(), startKeys, chapterIndex, locale)!;
}
document.addEventListener('visibilitychange', () => {
	if (document.visibilityState === 'hidden') pause(MARKER.PAUSE_HIDDEN);
	else checkPersistence();
});
window.addEventListener('pagehide', save);
// Give IndexedDB time to finish before a development reload tears down the page.
import.meta.hot?.on('vite:beforeFullReload', save);
// Switching to another window saves first, so a takeover there finds current progress.
window.addEventListener('blur', () => pause(MARKER.PAUSE_BLUR));
takeover.addEventListener('click', async () => {
	if (!await claimWriter(true)) return;
	setWriter(true);
	// shortcut: the old writer's last unsaved second may land after this reload and be lost; confirm the handoff over BroadcastChannel in S2.8.
	if (engine && !drilling) await openChapter(book, bookId, chapterIndex);
});
databaseEvents.addEventListener('versionchange', () => {
	outdated = true;
	// Saves pending progress before storage closes the connection.
	setWriter(false);
	outdatedNotice.hidden = false;
});
databaseEvents.addEventListener('blocked', () => {
	status.textContent = 'Close other Zen-type tabs to finish the update.';
});
document.querySelector<HTMLButtonElement>('#reload')!.addEventListener('click', () => location.reload());
if (CSS.highlights) {
	// Web Locks exist only in secure contexts; without them every tab writes, as before.
	setWriter(!('locks' in navigator) || await claimWriter(false));
}
else {
	typingPage.innerHTML = `<main class="wrap"><div class="empty-state" role="alert">
	<h1 class="empty-state__title">Update your browser to type</h1>
	<p class="empty-state__text">This browser can’t highlight typed text. Update it or open Zen-type in a recent version of Chrome, Firefox, Safari or Edge.</p>
	<a class="button" href="#/">Back to home</a></div></main>`;
}
let refreshAfterSync = false;
let loadedProgressTime = 0;

export function canSync(): boolean {
	return !input.readOnly && (!typingShown || !typedSincePause);
}

export function syncedHistory(): void {
	refreshAfterSync = true;
	settings.replaceAll(loadSettings(settingsStorage));
	if (typingShown && engine && canSync() && !drilling) void openChapter(book, bookId, chapterIndex, true);
}

// Resets the chapter's progress and chapter statistics; typing statistics keep every session.
const moreMenu = document.querySelector<HTMLElement>('#more-menu')!;
const startOverButton = document.querySelector<HTMLButtonElement>('#start-over')!;
const startOverConfirm = document.querySelector<HTMLDialogElement>('#start-over-confirm')!;
// The writer tab's chapter state in memory would overwrite a reset made in a reader tab on its next flush.
moreMenu.ontoggle = () => { startOverButton.disabled = input.readOnly || !engine; };
// A popover stays in the top layer after its page hides, so links close it.
for (const link of moreMenu.querySelectorAll('a')) link.onclick = () => moreMenu.hidePopover();
startOverButton.onclick = async () => {
	moreMenu.hidePopover();
	startOverConfirm.returnValue = '';
	startOverConfirm.showModal();
	await new Promise(resolve => startOverConfirm.addEventListener('close', resolve, { once: true }));
	if (startOverConfirm.returnValue !== 'accept' || input.readOnly) return;
	const chapter = book.chapters[chapterIndex]!;
	// IndexedDB runs this flush before the reset, so the reset wins.
	save();
	try {
		await resetChapter(bookId, chapterIndex, book.textHash, chapter.start, chapter.end);
	}
	catch (error) {
		status.textContent = `Could not start the chapter over: ${String(error)}`;
		return;
	}
	// A session that started before the reset would not count in the chapter view.
	sessions.current = undefined;
	await openChapter(book, bookId, chapterIndex);
	tabs.postMessage({ type: 'progress', bookId, chapter: chapterIndex } satisfies TabMessage);
	input.focus({ preventScroll: true });
};

const startHereConfirm = document.querySelector<HTMLDialogElement>('#start-here-confirm')!;
// Moves typing to a paragraph start on the read page (U11.2); statistics keep the earlier typing.
startHere.onclick = async () => {
	const offset = reader.pageParagraphStart();
	const source = reader.previewChapter;
	if (offset === undefined || !source || input.readOnly) return;
	const index = book.chapters.indexOf(source);
	const paragraph = book.text.slice(offset, offset + 61).split('\n')[0]!;
	const shortened = paragraph.length > 60 ? `${paragraph.slice(0, 60).trimEnd()}…` : paragraph;
	// The quote ends the sentence, so it needs closing punctuation.
	const opening = /[.!?…:;’”]$/.test(shortened) ? shortened : `${shortened}.`;
	startHereConfirm.querySelector('#start-here-text')!.textContent = `Typing continues at “${opening}” Untyped text before it shows as skipped, not as errors. Text typed after its start shows as not typed; your statistics keep it.`;
	startHereConfirm.returnValue = '';
	startHereConfirm.showModal();
	await new Promise(resolve => startHereConfirm.addEventListener('close', resolve, { once: true }));
	if (startHereConfirm.returnValue !== 'accept' || input.readOnly) return;
	// Open keys would be dropped with the old position, and their statistics with them.
	if (index === chapterIndex) {
		engine.commitTyped();
		buffer.add(engine.drain());
	}
	// IndexedDB runs this flush before the restart, so the restart wins.
	save();
	try {
		let state = index === chapterIndex ? engine.state() : null;
		let flags = charStats.flags(source.start, source.end);
		if (index !== chapterIndex) {
			const record = await loadProgress(bookId, index);
			state = fromRecord(record, book.textHash, source.start, source.end);
			flags = flagsFromRecord(state ? record : undefined, source.start, source.end);
		}
		await restartChapterAt(bookId, index, book.textHash, state, flags, source.start, source.end, offset, book.text.slice(offset, offset + PROGRESS_CONTEXT_CHARS), now());
	}
	catch (error) {
		status.textContent = `Could not start typing here: ${String(error)}`;
		return;
	}
	readChapter = undefined;
	typingHint.hidden = false;
	await openChapter(book, bookId, index);
	tabs.postMessage({ type: 'progress', bookId, chapter: index } satisfies TabMessage);
};

export function showRoute(route: Route): void {
	typingShown = (route.screen === 'typing' || route.screen === 'drill') && !!CSS.highlights;
	// Blur pauses the session before the typing page hides.
	if (!typingShown) {
		previewBeat = false;
		keySound.setMetronome(0);
		navigation.close();
		document.querySelector<HTMLDialogElement>('#typing-setup')?.close();
		closeChapterReport();
		input.blur();
	}
	// After the blur: the pause it causes, or the click on a menu link before it, writes a summary that belongs to the typing page only.
	sessionLine.textContent = '';
	typingPage.hidden = route.screen !== 'typing' && route.screen !== 'drill';
	showAmbience();
	showPageTitle();
	if (route.screen === 'drill' && typingShown) {
		showSettings(false);
		readChapter = undefined;
		typingHint.hidden = false;
		if (pendingDrill) openDrill(pendingDrill);
		else if (drilling) input.focus({ preventScroll: true });
		// After a reload the drill text is gone.
		else location.replace(routeHash({ screen: 'stats' }));
		pendingDrill = undefined;
		return;
	}
	if (route.screen !== 'typing' || !typingShown) return;
	showSettings(!!route.settings);
	readChapter = 'read' in route ? route.chapter : undefined;
	typingHint.hidden = readChapter !== undefined;
	updateLiveAids();
	const chapter = readChapter === undefined ? route.chapter ?? chapterIndex : chapterIndex;
	if (!refreshAfterSync && engine && bookId === route.bookId && book.chapters[chapter]) {
		// A book still loading would open after this route and override it.
		++loadVersion;
		if (chapter !== chapterIndex) void openChapter(book, bookId, chapter);
		else {
			if (route.settings && readChapter === undefined) history.replaceState(null, '', routeHash({ screen: 'typing', bookId, chapter }));
			reader.render();
			void updatePagination();
			if (readChapter !== undefined) startReading(readChapter);
			else input.focus({ preventScroll: true });
		}
	}
	else {
		refreshAfterSync = false;
		// Reader mode keeps the engine on the last typed chapter.
		void loadBook(route.bookId, readChapter === undefined ? route.chapter : undefined);
	}
}

// Rebuild from raw (S3.10), run from the browser console after an aggregator fix: `await zenTypeRebuildStats()`.
// shortcut: console only; add a button once the statistics screen (U12) exists.
Object.assign(globalThis, {
	zenTypeRebuildStats: async () => {
		if (input.readOnly) throw new Error('Only the writer tab may rebuild statistics');
		save();
		const result = await rebuildAggregates(fetchBook);
		if (!result.skipped.length) tabs.postMessage({ type: 'stats-updated' } satisfies TabMessage);
		return result;
	},
});
