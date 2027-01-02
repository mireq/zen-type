<script lang="ts">
	import { untrack } from 'svelte';
	import { defaultBookId, loadBook, loadRemaps } from '../book/books.ts';
	import { speed, type DayUnitRecord } from '../store/stats.ts';
	import { loadSettings } from '../settings/settings.ts';
	import { loadBookSessions, loadChapterResets, loadChapterStats, loadDaily, loadDayUnits, loadSessions, loadTrainingNeeds } from '../store/storage.ts';
	import { ACTIVITY_LEVELS, activityCuts, activityDays, chapterRecordsSinceReset, charKeyMap, combinations, dayTotals, defaultRange, drillText, MIN_CHART_SESSION_MS, MIN_KEY_SAMPLES, progressPoints, sessionInChapter, sortKeys, sortProgress, type ActivityDay, type Combination, type DayRange, type KeyboardKey, type KeyColumn, type ProgressColumn } from '../store/views.ts';	import Chart, { axis, fromZero, round, speedFill, type ChartOptions } from './Chart.svelte';
	import { fingerStats, heatLevel, isTouchPlatform, KEYBOARD_LANGUAGES, KEYBOARD_PLATFORMS, keyboardRows, LAYOUT_STORAGE_KEY, pickedLayout, PLATFORM_NAMES, type Finger, type KeyCap } from './keyboard.ts';
	import { routeHash } from './router.ts';
	import { SESSION_STATS_EVENT, startDrill } from './typing.ts';

	// With a scope the page shows one chapter; the shell remounts the page when the scope changes.
	let { revision, scope }: { revision: number; scope?: { bookId: string; chapter: number } | undefined } = $props();
	let range = $state<DayRange>(defaultRange(Date.now()));
	let keyShade = $state<'speed' | 'slips'>('speed');
	// The sessions table can hold thousands of rows, so it shows one page at a time.
	const TABLE_PAGE_SIZE = 20;
	let tableSort = $state<{ column: ProgressColumn; descending: boolean }>({ column: 'startedAt', descending: true });
	let tablePage = $state(0);
	// Derived, so the labels read their translation after the locale loads.
	const sessionColumns = $derived<{ column: ProgressColumn; label: string }[]>([
		{ column: 'startedAt', label: 'Session' },
		{ column: 'activeMs', label: 'Duration' },
		{ column: 'wpm', label: 'Speed' },
		{ column: 'accuracy', label: 'Accuracy' },
		{ column: 'consistency', label: 'Consistency' },
	]);

	function openSession(sessionId: string) {
		dispatchEvent(new CustomEvent(SESSION_STATS_EVENT, { detail: sessionId }));
	}

	/** Active typing time as m:ss, the same style as the session chart's time axis. */
	function duration(activeMs: number): string {
		const seconds = Math.round(activeMs / 1000);
		return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
	}

	function sortTable(column: ProgressColumn) {
		tableSort = { column, descending: tableSort.column === column ? !tableSort.descending : true };
		tablePage = 0;
	}
	let keyView = $state<'map' | 'table'>('map');
	let keyLayer = $state<'all' | 'small' | 'big'>('all');
	/** The `all` layer counts a key's chars with and without Shift as one key, keyed by its base char. */
	function capKeys(charDays: readonly DayUnitRecord[], rows: readonly KeyCap[][]): Map<string, KeyboardKey> {
		const baseOf = new Map(rows.flat().map(cap => [cap.shift, cap.base]));
		return new Map(charKeyMap(charDays.map(day => ({ ...day, gram: baseOf.get(day.gram) ?? day.gram }))).map(key => [key.code, key]));
	}
	let keySort = $state<{ column: KeyColumn; descending: boolean }>({ column: 'presses', descending: true });
	let showRareKeys = $state(false);
	const keyColumns = $derived<{ column: KeyColumn; label: string }[]>([
		{ column: 'key', label: 'Key' },
		{ column: 'presses', label: 'Presses' },
		{ column: 'time', label: 'Median time' },
		{ column: 'accuracy', label: 'Accuracy' },
	]);
	function sortKeyTable(column: KeyColumn) {
		keySort = { column, descending: keySort.column === column ? !keySort.descending : column !== 'key' };
	}
	const fingerNames = $derived<Record<Finger, string>>({
		'left-pinky': 'Left pinky', 'left-ring': 'Left ring finger', 'left-middle': 'Left middle finger', 'left-index': 'Left index finger', 'left-thumb': 'Left thumb',
		'right-thumb': 'Right thumb', 'right-index': 'Right index finger', 'right-middle': 'Right middle finger', 'right-ring': 'Right ring finger', 'right-pinky': 'Right pinky',
	});
	const keyName = (char: string) => char === ' ' ? /* @wc-include */ 'Space' : char === '\n' ? /* @wc-include */ 'Enter' : char;

	let layout = $state(pickedLayout(loadSettings(localStorage).keyboard));
	function pickLayout(change: Partial<typeof layout>) {
		layout = { ...layout, ...change };
		localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layout));
	}
	const keyRows = $derived(keyboardRows(layout.language, layout.platform));
	const languageNames = new Intl.DisplayNames([document.documentElement.lang], { type: 'language' });

	/** Sample words come from the last opened book, so the combinations show words the user will meet. */
	let sampleBook: Awaited<ReturnType<typeof loadBook>> | undefined;
	async function sampleText(): Promise<string> {
		try {
			sampleBook = await loadBook(localStorage.getItem('zen-type:book') ?? defaultBookId);
			return sampleBook.text;
		}
		catch (error) {
			// Without a book the combinations show no sample words.
			console.error(error);
			return '';
		}
	}
	// A lone space reads as nothing to a screen reader.
	const gramName = (gram: string) => gram === ' ' ? /* @wc-include */ 'space' : gram;
	/** Practice text (U12.5) from the sample book's sentences with the combination; the example words stand in when no sentence fits. */
	function practice(combo: Combination): void {
		if (!sampleBook) return;
		const text = drillText(sampleBook.text, [combo.gram]) || combo.examples.join(' ');
		void startDrill({ title: `Practice: ${combo.gram}`, author: sampleBook.title, language: sampleBook.language }, text);
	}

	async function load({ from, to }: DayRange) {
		if (scope) return loadChapter(scope, from, to);
		const [sessions, charDays, training, text] = await Promise.all([loadSessions(from, to), loadDayUnits(from, to, 1), loadTrainingNeeds(), sampleText()]);
		const typed = sessions.filter(session => session.activeMs > 0).toSorted((a, b) => b.startedAt - a.startedAt);
		return { sessions: typed, progress: progressPoints(typed), charDays, keys: new Map(charKeyMap(charDays).map(key => [key.code, key])), combos: combinations(training, text), chapter: undefined };
	}

	/** Keys and combinations are not stored per chapter, so the chapter view shows sessions and chapter totals only. */
	async function loadChapter({ bookId, chapter: index }: { bookId: string; chapter: number }, from: string, to: string) {
		const [book, remaps, sessions, chapterRecords, resets] = await Promise.all([loadBook(bookId), loadRemaps(bookId), loadSessions(from, to), loadChapterStats(bookId), loadChapterResets(bookId)]);
		const chapter = book.chapters[index];
		if (!chapter) throw new Error(`The book has no chapter ${index + 1}`);
		const resetAt = resets.get(index);
		const chapterResets = new Map(resetAt === undefined ? [] : [[index, resetAt]]);
		const typed = sessions.filter(session => session.bookId === bookId && session.startedAt > (resetAt ?? -Infinity) && sessionInChapter(session, book.textHash, chapter, remaps)).toSorted((a, b) => b.startedAt - a.startedAt);
		const records = resetAt === undefined ? chapterRecords : chapterRecordsSinceReset(chapterRecords, chapterResets, await loadBookSessions(bookId, resetAt), book, remaps);
		const record = records.find(entry => entry.chapter === index);
		const totals = record && record.attempts > 0 ? { wpm: speed([record]).wpm, accuracy: 1 - record.errors / record.attempts, activeMs: record.activeMs } : undefined;
		return { sessions: typed, progress: progressPoints(typed), charDays: [], keys: new Map(), combos: { bigrams: [], trigrams: [] }, chapter: { title: chapter.title, totals } };
	}
	let page = $state.raw(untrack(() => load(range)));
	let shownRange = untrack(() => range);
	let latest: typeof page | undefined;
	// A new range shows its loading state; a sync reload swaps in once loaded, so the page does not flash.
	$effect(() => {
		const current = range;
		void revision;
		if (current !== shownRange) {
			shownRange = current;
			latest = page = load(current);
			return;
		}
		if (!latest) {
			latest = page;
			return;
		}
		const next = latest = load(current);
		void next.then(() => { if (next === latest) page = next; }, console.error);
	});

	// The activity bar always shows the last year, so a picked day keeps its neighbors in view.
	let activity = $state.raw<ActivityDay[]>([]);
	$effect(() => {
		void revision;
		if (scope) return;
		const year = defaultRange(Date.now());
		loadDaily(year.from, year.to).then(records => { activity = activityDays(dayTotals(records), year); }, console.error);
	});

	let tip: HTMLElement | undefined;
	// Raw, so the day stays the same object as in `activity` and the anchor check by identity works.
	let tipDay = $state.raw<ActivityDay>();

	function showTip(entry: ActivityDay) {
		tipDay = entry;
		if (!tip?.matches(':popover-open')) tip?.showPopover();
	}

	function hideTip() {
		tip?.hidePopover();
		tipDay = undefined;
	}

	let keyTip: HTMLElement | undefined;
	// `position` anchors the tip, since one char can sit on two keys.
	let tipKey = $state<{ code: string; label: string; position: string }>();

	function showKeyTip(code: string, label: string, position: string) {
		tipKey = { code, label, position };
		if (!keyTip?.matches(':popover-open')) keyTip?.showPopover();
	}

	function hideKeyTip() {
		keyTip?.hidePopover();
		tipKey = undefined;
	}

	function pickDay(day: string) {
		range = range.from === day && range.to === day ? defaultRange(Date.now()) : { from: day, to: day };
	}

	function setRange(edge: 'from' | 'to', value: string) {
		// An emptied or reversed date keeps the previous range.
		const next = { ...range, [edge]: value };
		if (value && next.from <= next.to) range = next;
	}

	// Month names follow the app language set in main.ts, not the browser's.
	const dateTime = new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' });
	const date = new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: 'medium' });
	const longDate = new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: 'full' });
	const time = new Intl.DateTimeFormat(document.documentElement.lang, { timeStyle: 'short' });
	const percent = (share: number): string => `${(share * 100).toFixed(1)}%`;

	const progressOptions: ChartOptions = (library, color, font) => ({
		scales: { x: { time: true }, y: fromZero(library), accuracy: { range: [0, 100], dir: -1 } },
		axes: [axis(color, font, { grid: { show: false } }), axis(color, font, { label: /* @wc-include */ 'wpm', stroke: color('--color-primary-strong') }), axis(color, font, { scale: 'accuracy', side: 1, label: /* @wc-include */ 'accuracy %', stroke: color('--color-cta'), grid: { show: false } })],
		series: [
			{ label: 'Date', value: (_chart, value) => value === null ? '' : dateTime.format(value * 1000) },
			{ label: 'Session', stroke: color('--color-primary'), paths: () => null, points: { show: true, size: 5, fill: color('--color-primary') }, value: (_chart, value) => `${round(value)} wpm` },
			{ label: 'Speed trend', stroke: color('--color-primary-strong'), fill: speedFill(color('--color-primary')), width: 3, paths: library.paths.spline!(), points: { show: false }, value: (_chart, value) => `${round(value)} wpm` },
			{ label: 'Accuracy trend', scale: 'accuracy', stroke: color('--color-cta'), width: 2, paths: library.paths.spline!(), points: { show: false }, value: (_chart, value) => value === null ? '·' : `${value.toFixed(1)}%` },
		],
	});
</script>

{#snippet sortHeader(column: ProgressColumn, text: string)}
	{@const sorted = tableSort.column === column}
	<th scope="col" aria-sort={sorted ? (tableSort.descending ? 'descending' : 'ascending') : undefined}>
		<button class="stats__sort" type="button" onclick={() => sortTable(column)}>{text}<span class="stats__sort-mark" aria-hidden="true">{sorted ? (tableSort.descending ? '↓' : '↑') : '↕'}</span></button>
	</th>
{/snippet}

<div class="page-head">
	<div>
		{#if scope}
			<h1 class="page-head__title">Chapter {scope.chapter + 1} <em>statistics</em></h1>
			<p class="page-head__meta"><a href={routeHash({ screen: 'typing', bookId: scope.bookId, chapter: scope.chapter })}>Back to the chapter</a> · <a href={routeHash({ screen: 'stats' })}>All statistics</a></p>
		{:else}
			<h1 class="page-head__title">Your <em>statistics</em></h1>
		{/if}
		<p class="page-head__meta">Speed, accuracy{scope ? '' : /* @wc-include */ ' and keys'} from {date.format(new Date(`${range.from}T00:00`))} to {date.format(new Date(`${range.to}T00:00`))}.</p>
	</div>
	<div class="page-head__actions stats__range">
		<label class="stats__date"><span class="label">From</span><input type="date" value={range.from} max={range.to} onchange={(event) => setRange('from', event.currentTarget.value)}></label>
		<label class="stats__date"><span class="label">To</span><input type="date" value={range.to} min={range.from} onchange={(event) => setRange('to', event.currentTarget.value)}></label>
	</div>
</div>

{#if activity.some(entry => entry.chars > 0)}
	{@const cuts = activityCuts(activity.map(entry => entry.chars))}
	<div class="stats__card stats__activity">
		<!-- A narrow screen scrolls the bar; it shows the latest weeks on load and after every resize. -->
		<div class="activity" {@attach (node) => { const observer = new ResizeObserver(() => { node.scrollLeft = node.scrollWidth; }); observer.observe(node); return () => observer.disconnect(); }} role="group" aria-label="Characters typed per day; pick a day to show only that day">
			{#each activity as entry, index (entry.day)}
				{@const style = index === 0 ? `grid-row-start: ${entry.weekday + 1}` : undefined}
				{@const label = `${date.format(new Date(`${entry.day}T00:00`))}: ${entry.chars.toLocaleString()} characters`}
				{#if entry.chars > 0}
					<button class={['activity__day', `activity__day--level-${entry.level}`]} type="button" {style} style:anchor-name={tipDay === entry ? '--activity-tip' : undefined} aria-label={label} aria-pressed={range.from === entry.day && range.to === entry.day} onclick={() => pickDay(entry.day)} onpointerenter={() => showTip(entry)} onpointerleave={hideTip} onfocus={() => showTip(entry)} onblur={hideTip}></button>
				{:else}
					<span class="activity__day" {style} style:anchor-name={tipDay === entry ? '--activity-tip' : undefined} aria-hidden="true" onpointerenter={() => showTip(entry)} onpointerleave={hideTip}></span>
				{/if}
			{/each}
		</div>
		<!-- One shared tooltip in the top layer, so the scrolling bar does not clip it; CSS anchor positioning places it at the day. -->
		<div class="tip" popover="manual" role="tooltip" style:position-anchor="--activity-tip" {@attach (node) => { tip = node; }}>
			{#if tipDay}
				<strong class="tip__title">{longDate.format(new Date(`${tipDay.day}T00:00`))}</strong>
				{#if tipDay.total}
					<dl>
						<dt>Characters typed</dt><dd>{tipDay.total.chars.toLocaleString()}</dd>
						<dt>Time typed</dt><dd>{Math.ceil(tipDay.total.activeMs / 60_000)} min</dd>
						<dt>Speed</dt><dd>{Math.round(tipDay.total.wpm)} wpm</dd>
						<dt>Accuracy</dt><dd>{percent(tipDay.total.accuracy)}</dd>
					</dl>
				{:else}
					<p>No typing</p>
				{/if}
			{/if}
		</div>
		<ul class="activity__legend" aria-label="Characters per day">
			{#each Array.from({ length: ACTIVITY_LEVELS }, (_, index) => ACTIVITY_LEVELS - index) as level (level)}
				{@const lower = cuts[level - 2]}
				{@const upper = cuts[level - 1]}
				<!-- Close days can floor two cuts to one number; that level holds no day then. -->
				{#if lower !== upper}
					<li><span class={['activity__day', `activity__day--level-${level}`]}></span>{lower === undefined ? `< ${upper?.toLocaleString()}` : upper === undefined ? `≥ ${lower.toLocaleString()}` : `${lower.toLocaleString()} – ${upper.toLocaleString()}`}</li>
				{/if}
			{/each}
			<li><span class="activity__day"></span>0</li>
		</ul>
	</div>
	<p class="stats__note muted">Darker days mean more typing. Click a day to see only that day.</p>
{/if}

{#await page}
	<p class="page-head__meta" role="status">Loading statistics…</p>
{:then { sessions, progress, charDays, keys, combos, chapter }}
	{#if chapter}
		<!-- Chapter totals cover all typing of the chapter, not only the date range. -->
		<p class="stats__note">{[chapter.title, ...(chapter.totals ? [`${Math.round(chapter.totals.wpm)} wpm`, `${percent(chapter.totals.accuracy)} accuracy`, `${Math.round(chapter.totals.activeMs / 60_000)} min typed in total`] : [])].join(' · ')}</p>
	{/if}
	{#if !sessions.length}
		<div class="empty-state"><span class="empty-state__mark" aria-hidden="true">§</span><h2 class="empty-state__title">{scope ? 'No typing in this chapter' : 'No typing in this range'}</h2><p class="empty-state__text">Type a page or two, or choose a wider date range.</p>{#if scope}<a class="button" href={routeHash({ screen: 'typing', bookId: scope.bookId, chapter: scope.chapter })}>Type this chapter</a>{:else}<a class="button" href={routeHash({ screen: 'home' })}>Choose a book</a>{/if}</div>
	{:else}
		{@const totals = speed(sessions)}
		{@const pageCount = Math.max(1, Math.ceil(progress.length / TABLE_PAGE_SIZE))}
		<!-- A narrower range can leave the stored page past the end. -->
		{@const currentPage = Math.min(tablePage, pageCount - 1)}
		{@const matchedChars = sessions.reduce((sum, entry) => sum + entry.matchedChars, 0)}
		<!-- Same accuracy as one session in progressPoints, over all sessions of the range. -->
		{@const errors = sessions.reduce((sum, entry) => sum + entry.series.errors.reduce((count, bucket) => count + bucket, 0), 0)}
		<!-- Short sessions give wild speeds (8 chars in 0.3 s) and sessions without a matched char give zeros, so the chart and its trend skip them; the table keeps them. -->
		{@const chartPoints = progressPoints(sessions.filter(session => session.activeMs >= MIN_CHART_SESSION_MS && session.matchedChars > 0))}
		<section class="stats__section stats__wash wave-band" aria-labelledby="stats-progress">
			<h2 class="running-head" id="stats-progress"><span class="running-head__number">§ 1</span><span class="running-head__title">Progress</span></h2>
			<ul class="stats__tiles" aria-label="Totals for the date range">
				<li class="stats__tile"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg><span class="stats__tile-label">Average speed</span><span class="stats__tile-value">{Math.round(totals.wpm)} wpm</span></li>
				<li class="stats__tile stats__tile--moss"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0"/></svg><span class="stats__tile-label">Average accuracy</span><span class="stats__tile-value">{percent(matchedChars + errors ? matchedChars / (matchedChars + errors) : 1)}</span></li>
				<li class="stats__tile"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M7 2v4m10-4v4M3 9h18"/></svg><span class="stats__tile-label">Active days</span><span class="stats__tile-value">{new Set(sessions.map(entry => entry.day)).size}</span></li>
				<li class="stats__tile stats__tile--moss"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/></svg><span class="stats__tile-label">Characters typed</span><span class="stats__tile-value">{matchedChars.toLocaleString()}</span></li>
			</ul>
			<div class="stats__card">
				<Chart label="Speed per session with its trend, and the accuracy trend" options={progressOptions} data={[chartPoints.map(point => point.startedAt / 1000), chartPoints.map(point => point.wpm), chartPoints.map(point => point.trendWpm), chartPoints.map(point => point.trendAccuracy * 100)]} />
			</div>
		</section>

		{#if scope}
			<p class="stats__note muted">Sessions count in the chapter where they started. Keys and combinations cover all books: see <a href={routeHash({ screen: 'stats' })}>all statistics</a>.</p>
		{:else}
		<section class="stats__section" aria-labelledby="stats-keys">
			<h2 class="running-head" id="stats-keys"><span class="running-head__number">§ 2</span><span class="running-head__title">Keyboard</span></h2>
			<div class="stats__card stats__keyboard">
				<div>
					<div class="stats__key-controls">
						<div class="segmented" role="group" aria-label="Show keys as">
							<button class="segmented__option" type="button" aria-pressed={keyView === 'map'} onclick={() => (keyView = 'map')}>Map</button>
							<button class="segmented__option" type="button" aria-pressed={keyView === 'table'} onclick={() => (keyView = 'table')}>Table</button>
						</div>
						{#if keyView === 'map'}
							<div class="segmented" role="group" aria-label="Shade keys by">
								<button class="segmented__option" type="button" aria-pressed={keyShade === 'speed'} onclick={() => (keyShade = 'speed')}>Speed</button>
								<button class="segmented__option" type="button" aria-pressed={keyShade === 'slips'} onclick={() => (keyShade = 'slips')}>Slips</button>
							</div>
							<div class="segmented" role="group" aria-label="Key layer">
								<button class="segmented__option" type="button" aria-pressed={keyLayer === 'all'} onclick={() => (keyLayer = 'all')}>All</button>
								<button class="segmented__option" type="button" aria-pressed={keyLayer === 'small'} onclick={() => (keyLayer = 'small')}>Small</button>
								<button class="segmented__option" type="button" aria-pressed={keyLayer === 'big'} onclick={() => (keyLayer = 'big')}>Big</button>
							</div>
						{:else}
							<div class="segmented" role="group" aria-label="Keys shown">
								<button class="segmented__option" type="button" aria-pressed={!showRareKeys} onclick={() => (showRareKeys = false)}>{MIN_KEY_SAMPLES}+ presses</button>
								<button class="segmented__option" type="button" aria-pressed={showRareKeys} onclick={() => (showRareKeys = true)}>All keys</button>
							</div>
						{/if}
					</div>
					{#if keyView === 'map'}
						{@const layerKeys = keyLayer === 'all' ? capKeys(charDays, keyRows) : keys}
						<div class={['keymap', 'keymap--full', isTouchPlatform(layout.platform) && 'keymap--touch']} aria-hidden="true">
							{#each keyRows as row, rowIndex (rowIndex)}
								<div class="keymap__row">
									{#each row as cap, capIndex (capIndex)}
										{@const char = keyLayer === 'big' ? cap.shift : cap.base}
										<!-- All: a letter shows its capital like a printed keycap; other keys show the Shift char above the base char. -->
										{@const twoChars = keyLayer === 'all' && cap.shift !== cap.base && cap.shift !== cap.base.toLocaleUpperCase(layout.language)}
										{@const label = keyLayer === 'all' && !twoChars ? keyName(cap.shift) : keyName(char)}
										{@const position = `${rowIndex} ${capIndex}`}
										{@const key = layerKeys.get(char)}
										<!-- Too few presses to rank: shown as the best shade until the key has enough. -->
										{@const heat = key?.n && key.n < MIN_KEY_SAMPLES ? 1 : heatLevel(keyShade === 'speed' ? key?.speedShade : key?.errorShade)}
										<i class={['keymap__key', heat && `keymap__key--heat-${heat}`, twoChars && 'keymap__key--two', char === '\n' && 'keymap__key--enter', char === ' ' && 'keymap__key--space']} style:anchor-name={tipKey?.position === position ? '--key-tip' : undefined} aria-hidden="true" onpointerenter={() => showKeyTip(char, twoChars ? `${cap.shift} ${cap.base}` : label, position)} onpointerleave={hideKeyTip}>{#if twoChars}<span>{cap.shift}</span><span>{cap.base}</span>{:else}{label}{/if}</i>
									{/each}
								</div>
							{/each}
						</div>
						<!-- Pointer only: screen readers get the same numbers from the hidden table below. -->
						<div class="tip" popover="manual" aria-hidden="true" style:position-anchor="--key-tip" {@attach (node) => { keyTip = node; }}>
							{#if tipKey}
								{@const key = layerKeys.get(tipKey.code)}
								<strong class="tip__title">{tipKey.label}</strong>
								{#if key?.n}
									<dl>
										<dt>Presses</dt><dd>{key.n.toLocaleString()}</dd>
										<dt>Median time</dt><dd>{key.medianMs === undefined ? '·' : `${Math.round(key.medianMs)} ms`}</dd>
										<dt>Slips</dt><dd>{percent(key.errorRate)}</dd>
									</dl>
									{#if key.n < MIN_KEY_SAMPLES}
										<p>Too few presses to rate. Shown as ideal until {MIN_KEY_SAMPLES} presses.</p>
									{/if}
								{:else}
									<p>Not typed yet</p>
								{/if}
							{/if}
						</div>
					{/if}
				</div>
				<aside class="stats__aside">
					<h3 class="stats__aside-title">Your keys at a glance</h3>
					{#if keyView === 'map'}
						<p class="stats__note">{keyShade === 'speed' ? 'Darker keys are slower.' : 'Darker keys slipped more often.'} Keys with fewer than {MIN_KEY_SAMPLES} presses show as ideal.</p>
						<div class="stats__key-layouts">
							<label class="stats__key-layout"><span class="label">Layout</span><span class="navigation-select"><select value={layout.language} onchange={event => pickLayout({ language: event.currentTarget.value })}>
								{#each KEYBOARD_LANGUAGES as language (language)}<option value={language}>{languageNames.of(language) ?? language}</option>{/each}
							</select></span></label>
							<label class="stats__key-layout"><span class="label">Platform</span><span class="navigation-select"><select value={layout.platform} onchange={event => pickLayout({ platform: KEYBOARD_PLATFORMS[event.currentTarget.selectedIndex]! })}>
								{#each KEYBOARD_PLATFORMS as platform (platform)}<option value={platform}>{PLATFORM_NAMES[platform]}</option>{/each}
							</select></span></label>
						</div>
					{:else}
						<p class="stats__note">Every typed char, Shift chars apart. Sort by a column header.</p>
					{/if}
				</aside>
				{#if keyView === 'table'}
					<div class="stats__table">
						<table>
							<thead><tr>
								{#each keyColumns as { column, label } (column)}
									{@const sorted = keySort.column === column}
									<th scope="col" aria-sort={sorted ? (keySort.descending ? 'descending' : 'ascending') : undefined}>
										<button class="stats__sort" type="button" onclick={() => sortKeyTable(column)}>{label}<span class="stats__sort-mark" aria-hidden="true">{sorted ? (keySort.descending ? '↓' : '↑') : '↕'}</span></button>
									</th>
								{/each}
							</tr></thead>
							<tbody>
								{#each sortKeys(keys.values(), keySort.column, keySort.descending, showRareKeys ? 0 : MIN_KEY_SAMPLES) as key (key.code)}
									<tr><th scope="row"><kbd class="kbd">{keyName(key.code)}</kbd></th><td>{key.n.toLocaleString()}</td><td>{key.medianMs === undefined ? '·' : `${Math.round(key.medianMs)} ms`}</td><td>{percent(1 - key.errorRate)}</td></tr>
								{:else}
									<tr><td colspan="4">{showRareKeys ? 'No keys typed yet.' : `No key has ${MIN_KEY_SAMPLES} presses yet.`}</td></tr>
								{/each}
							</tbody>
						</table>
					</div>
				{:else}
					<div class="stats__table">
						<h3 class="stats__aside-title">Fingers</h3>
						<table>
							<thead><tr><th scope="col">Finger</th><th scope="col">Presses</th><th scope="col">Median time</th><th scope="col">Accuracy</th></tr></thead>
							<tbody>
								{#each fingerStats(charDays, keyRows) as { finger, key } (finger)}
									<tr><th scope="row">{fingerNames[finger]}</th><td>{key ? key.n.toLocaleString() : 0}</td><td>{key?.medianMs === undefined ? '·' : `${Math.round(key.medianMs)} ms`}</td><td>{key ? percent(1 - key.errorRate) : '·'}</td></tr>
								{/each}
							</tbody>
						</table>
					</div>
					<!-- The wrapper hides the table: overflow does not clip a table box, so a hidden table still widens the page. -->
					<div class="visually-hidden"><table>
						<thead><tr><th scope="col">Key</th><th scope="col">Presses</th><th scope="col">Median time</th><th scope="col">Slips</th></tr></thead>
						<tbody>
							{#each Array.from(keys.values()) as key (key.code)}
								<tr><th scope="row">{keyName(key.code)}</th><td>{key.n}</td><td>{key.medianMs === undefined ? '·' : `${Math.round(key.medianMs)} ms`}</td><td>{percent(key.errorRate)}</td></tr>
							{/each}
						</tbody>
					</table></div>
				{/if}
			</div>
		</section>

		<section class="stats__section stats__wash wave-band" aria-labelledby="stats-combos">
			<h2 class="running-head" id="stats-combos"><span class="running-head__number">§ 3</span><span class="running-head__title">Tricky combinations</span></h2>
			{#if combos.bigrams.length || combos.trigrams.length}
				<div class="stats__combos">
					{#each [{ title: 'Three letters', list: combos.trigrams }, { title: 'Two letters', list: combos.bigrams }] as group (group.title)}
						{#if group.list.length}
							<div class="stats__card stats__table">
								<h3 class="stats__aside-title">{group.title}</h3>
								<table>
									<thead><tr><th scope="col">Keys</th><th scope="col">Presses</th><th scope="col">Slips</th><th scope="col">Median time</th><th scope="col">In words</th><th scope="col"><span class="visually-hidden">Practice</span></th></tr></thead>
									<tbody>
										{#each group.list as combo (combo.gram)}
											<tr>
												<th scope="row"><span class="visually-hidden">{combo.gram}</span><span class="stats__combo-keys" aria-hidden="true">{#each [...combo.gram] as character, index (index)}<kbd class="kbd">{character === ' ' ? '␣' : character}</kbd>{/each}</span></th>
												<td>{combo.n.toLocaleString()}</td>
												<td>{percent(combo.errorRate)}</td>
												<td>{combo.medianMs === undefined ? '·' : `${Math.round(combo.medianMs)} ms`}</td>
												<td class="stats__combo-words">{combo.examples.join(', ') || '·'}</td>
												<td><button class="button button--quiet button--small" type="button" aria-label="Practice {gramName(combo.gram)}" disabled={!combo.examples.length} onclick={() => practice(combo)}>Practice</button></td>
											</tr>
										{/each}
									</tbody>
								</table>
							</div>
						{/if}
					{/each}
				</div>
			{:else}
				<p class="muted">Type a few more pages to find the letter pairs that slow you down.</p>
			{/if}
			<p class="stats__note muted">Combinations cover all your typing, not only this date range.</p>
		</section>
		{/if}

		<section class="stats__section" aria-labelledby="stats-sessions">
			<h2 class="running-head" id="stats-sessions"><span class="running-head__number">§ {scope ? 2 : 4}</span><span class="running-head__title">Sessions</span></h2>
			<div class="stats__card stats__table">
				<table class="stats__sessions">
					<thead><tr>{#each sessionColumns as header (header.column)}{@render sortHeader(header.column, header.label)}{/each}</tr></thead>
					<tbody>
						{#each sortProgress(progress, tableSort.column, tableSort.descending).slice(currentPage * TABLE_PAGE_SIZE, (currentPage + 1) * TABLE_PAGE_SIZE) as point (point.sessionId)}
							<!-- The date button stretches over the row, so the whole row opens the session and keyboards reach it as one button. -->
							<tr><th scope="row"><button class="stats__session-link" type="button" aria-haspopup="dialog" onclick={() => openSession(point.sessionId)}><span>{date.format(point.startedAt)}</span> <span>{time.format(point.startedAt)}</span></button></th><td>{duration(point.activeMs)}</td><td>{round(point.wpm)} wpm</td><td>{percent(point.accuracy)}</td><td>{point.consistency === undefined ? '·' : percent(point.consistency)}</td></tr>
						{/each}
					</tbody>
				</table>
				{#if pageCount > 1}
					<nav class="stats__pager" aria-label="Sessions table pages">
						<button class="button button--ghost button--small" type="button" disabled={currentPage === 0} onclick={() => (tablePage = 0)}>First</button>
						<button class="button button--ghost button--small" type="button" disabled={currentPage === 0} onclick={() => (tablePage = currentPage - 1)}>Previous</button>
						<span class="stats__pager-status" aria-live="polite">Page {currentPage + 1} of {pageCount}</span>
						<button class="button button--ghost button--small" type="button" disabled={currentPage === pageCount - 1} onclick={() => (tablePage = currentPage + 1)}>Next</button>
						<button class="button button--ghost button--small" type="button" disabled={currentPage === pageCount - 1} onclick={() => (tablePage = pageCount - 1)}>Last</button>
					</nav>
				{/if}
			</div>
		</section>
	{/if}
{:catch error}
	<div class="empty-state" role="alert"><span class="empty-state__mark" aria-hidden="true">¶</span><h2 class="empty-state__title">Could not load statistics</h2><p class="empty-state__text">{error instanceof Error ? error.message : String(error)}</p></div>
{/await}
