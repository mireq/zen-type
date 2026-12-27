# 2026-12-27 Drill text builder (U12.5 unblock)

## Done
- `drillText(text, grams, limit = DRILL_CHARS)` in `src/store/views.ts`, next to `sampleWords`. It splits the book into sentences (after `.!?…` and at newlines), keeps pieces of 20 to 160 chars that contain a gram, ranks them by gram hits per char, takes them until about 240 chars, and returns them in book order.
- Test in `src/store/views.test.ts`; 18/18 pass, `npx tsc --noEmit` clean.
- Probe on the 1.2 MB alignment corpus: 4 to 9 ms per call, 240 to 264 chars. Probe: `~/temp/-home-mirec-Documents-Praca-python-marathype-web/drill/probe.ts`.

## Drill on click (later the same day)
- Decisions (user): drill keys update no key or combination statistics; drills are not sessions; a drill is gone after reload.
- `src/ui/router.ts`: new `{ screen: 'drill' }`, hash `#/drill`; router tests extended. `App.svelte` hides the app page for it like `typing`.
- `src/ui/typing.ts`: `startDrill(source, text)` builds a one-chapter `ReaderBook` (`bookHtml` then `parseBook`), keeps it in `pendingDrill` and sets `#/drill`. `openDrill` saves pending book keys first, then switches the engine with `bookId = ''` so the next book route reloads the book. While `drilling`: no `buffer.add` (keys, pause and resume markers), no sync, no chapter report, no session summary line; session stats and More buttons hidden, chapter button disabled; takeover and synced history do not reopen a chapter. The end shows "Practice done: N WPM, M% accuracy." and a link back to statistics. `showRoute` on `#/drill` without a pending or active drill (reload) goes to `#/stats`.
- `src/ui/StatsPage.svelte`: Practice button per combination row (aria label names the gram; a lone space reads "space"). Text: `drillText(book, [gram])`, else the example words. Title "Practice: <gram>", author = source book title.
- `drillText` quality fixes after a browser try on the demo book: split also after closing quotes; no split after a short capitalized word with a period ("Mr."); drop pieces that start lowercase or have unbalanced curly or straight quotes. Two more tests.
- Translations cs, sk, de, es, fr.

## State
- Tests: views, router, accents 25/25 pass. `tsc` and `svelte-check` clean.
- Browser (isolated profiles, Slovak UI): Practice button shown after seeding one weak `th` unit; click opens the drill; typing it whole leaves IndexedDB and localStorage byte-identical; return to the book resumes at the saved position; reload on `#/drill` lands on statistics.

## Warnings
- A read-only tab (another tab holds the writer lock) cannot type a drill either, though a drill saves nothing.
- Drill WPM uses the in-memory session clock; it is not comparable with saved sessions if the drill had long pauses.
- The "Mr." rule also joins sentences after "No." or "So."; marked `shortcut:`.

## Earlier blocker notes (resolved)
- `src/ui/typing.ts` ties every input to a book chapter: `openChapter(book, bookId, index)`, progress records (`toRecord(bookId, chapterIndex, textHash, ...)`), `saveLastChapter`, session headers (`sessions.input(..., bookId, textHash, ...)`), chapter report and tab sync messages.
- Possible approach: a synthetic one-chapter `ReaderBook` for the drill text, plus a flag that skips progress, last chapter and chapter report. The flag's reach depends on the open questions:
	- whether drill keys update key/combination statistics (`charStats`, training needs) and whether drill sessions show in sessions, activity and progress charts;
	- whether a drill has a URL that survives reload.

## Warnings
- The sentence split breaks after abbreviations ("Mr. Darcy"); marked `shortcut:`.
- Density ranking favors short gram-heavy fragments; on technical text it picks odd pieces. Not tried on a real novel.
