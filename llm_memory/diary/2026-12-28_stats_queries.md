# 2026-12-28 Stats queries (S8)

## Done
- S8.1: `ChapterRow.lastTyped` from `ChapterRecord.lastTypedDay` (`src/ui/chapters.ts`), shown as a "Last typed" column on the book page (`BookPage.svelte`, medium date). The column is hidden on narrow screens (`src/style.css`). Translations added for cs, de, es, fr, sk. `chapters.test.ts` passes 3/3; `tsc` and `svelte-check` are clean.
- Contract check: session series, progress points, keyboard map, combinations and chapter list all match the spec fields. Sessions, key map, daily and day units take `{from, to}`. Combinations and chapter totals are lifetime by earlier decisions (S9.4, StatsPage comment).
- No stats loader reads `rawChunks`; only flush, rebuild, backup and sync touch raw.

## Benchmark (S8.2)
Script: `~/temp/-home-mirec-Documents-Praca-python-marathype-web/s8-bench/bench.ts [chars]`, run from the repo root. It types Pride and Prejudice through the engine, 3 sessions a day over 365 days, flush every 200 chars, then times load plus view function (median of 3).

1M chars in fake IndexedDB (build 148 s):
- sessions + progressPoints: 22.7 ms
- physKeys + keyboardMap: 212.9 ms (9783 records, cursor over dayUnits)
- training + combinations: 88.1 ms
- daily + activityDays: 2.8 ms
- words + problemWords: 1833 ms (90337 records)
- chapter stats + rows: 5.9 ms
- last session + chart: 1.4 ms

## Warnings
- fake-indexeddb bug: `makeKeyRange` in `FDBCursor.js` keeps the lowest lower bound, so every `cursor.continue(key)` rescans from the range start. The upstream copy hangs the key-map query (over 270 s at 50k chars). The bench uses a patched copy in the scratch folder.
- fake-IDB timings are not browser timings. The key map takes 135 ms even at 400 chars, so its cost is mostly fixed overhead there.
- `problemWords` and `hesitationPoints` have no UI caller, so the slow word query is not on any screen yet.

## Split timings (1M chars, fake IndexedDB)
The bench now also times the parts of each slow query.
- Key map: the cursor takes 194.7 ms and `keyboardMap` takes 3.1 ms. One `getAll` per day in one transaction returns the same 9783 records in 85.9 ms.
- Training: `loadTrainingNeeds` takes 82.6 ms, and 73.1 ms of it is the `units` getAll. `combinations` takes 0.1 ms.
- Words: per-day `getAll` takes 723 ms, against 1733 ms with the cursor.
- Chapter rows: 5.9 to 148 ms between runs. `loadChapterOffsets` reads whole progress records with their key logs (its known shortcut).
- Conclusion: reading the records costs most of the time, not the view math. A faster read method alone will not reach 50 ms. The fix is fewer, smaller records: one record per day for physical keys, a cached training result, and offsets without key logs.

## Option 1 done (user choice)
- `loadDayUnits` (`src/store/storage.ts`): one `getAll` per calendar day in one transaction, range `[day, order]` to `[day, order, []]`, instead of a skipping cursor. Shortcut comment: multi-year ranges send one empty read per day.
- `loadTrainingNeeds`: module-level cache keyed by `globalCharCounter` and the stored weak list. Flushes raise the counter. `writeAggregates` (rebuild, sync merge, backup merge) deletes the weak list. Import replace swaps both. Shortcut comment: a units change that keeps both values serves the old result.
- New check in `storage.idb.test.ts`: clearing units and the weak list gives an empty result. Tests: storage 8/8, rebuild 4/4, backup 11/11, `tsc` clean.
- 1M chars, fake IndexedDB, after the change: key map 94.7 ms (was 208.9), training 0.1 ms cached and 99.3 ms on the first open after typing, words 796 ms (was 1733), sessions 20.5 ms, daily 2.9 ms, chapter rows 4.8 ms, session chart 0.1 ms.

## Layout fix
- At 744 px the "Last typed" column overflowed the chapter row (the play button was cut off). A new `@media (max-width: 960px)` block in `src/style.css` hides the column and restores the 6-column grid. Header stat labels may now wrap (`white-space: normal`), because the Slovak "NAPOSLEDY PÍSANÉ" overflowed 7rem by 34 px. Checked in Chrome at 744, 961 and 1200 px: no row overflow, and dates show as "5. 1. 2026".

## Real Chrome timing (1M chars, port 5199, test database deleted afterwards)
- The isolated browser context hits `QuotaExceededError` at about 634k chars. Use the default context on a separate port instead.
- Building the history took 653 s with one flush per session (about 914 chars). It used 71.5 MB.
- The browser tools cannot read files outside the repo, so the build script went in inline. A copy is at `s8-bench/browser-build.js`.
- Results (first open, median of 5):
	- Key map, new per-day getAll: 86.4 ms, 48.9 ms. The old cursor took 405.8 ms and 350.4 ms, so the new loader is 7 times faster. 9778 records.
	- Training plus combinations: 87.1 ms on the first open, 0.4 ms cached. The `units` getAll alone takes 46.5 ms.
	- Sessions plus progress points: 17.4 ms, 16.8 ms.
	- Daily plus activity days: 9.8 ms, 6.5 ms.
	- Chapter rows: 60.8 ms, 54.8 ms. `loadChapterOffsets` reads the key logs of 50 progress records.
	- Session chart: 3.1 ms, 0.2 ms.
	- Words (no screen): 456 ms, 397 ms.
- Seen in passing: the time-left text from `timeLeft` in `src/ui/chapters.ts` is not translated ("~ 16 min left" on the Slovak page). Wuchale does not scan `chapters.ts`.

## Time-left translation
- `src/ui/chapters.ts` is now in the Wuchale `typing` adapter list (`wuchale.config.js`). Its two template strings start with `~`, which Wuchale's default heuristic skips (non-letter start), so each has `/* @wc-include */`.
- Translations: cs "zbývá ~ {0} min" / "zbývá ~ {0} h"; de "noch ~ {0} Min." / "noch ~ {0} Std."; es "faltan ~ {0} min" / "faltan ~ {0} h"; fr "encore ~ {0} min" / "encore ~ {0} h"; sk "zostáva ~ {0} min" / "zostáva ~ {0} h". Each reads on with the existing "{0} at your pace" text. Not checked in the browser.

## Option 2 done (user choice)
- Schema version 7 (`migrations` in `storage.ts`):
	- New store `dayKeys`, key `day`, value `{day, keys: PhysicalKeyCounts[]}` (`DayKeysRecord`, `mergeDayKeys` in `stats.ts`). The migration moves `dayUnits` records of order `PHYSICAL_KEY_ORDER` (0) into it and deletes them. Order 0 stays reserved.
	- `progress` index `offsets` on `['bookId', 'chapter', 'textHash', 'offset']`. Records without an offset are not in it.
- Writers: `saveFlush` merges the flush's physical keys into the day's `dayKeys` record. `replayChunks` (`rebuild.ts`) builds `dayKeys`, and `writeAggregates` clears and writes it. Both transaction store lists include it. `dayUnitDeltas` no longer emits physical keys.
- Backup: `validBackupRecord` accepts `dayKeys`. Fixture `backup-fixtures/v7.json` was written. The import check of older fixtures now expects the physical keys to move: v4 has 9 records over the same days, with equal attempt sums.
- Readers: `loadDayKeys(from, to)` is one `getAll` on the day range. `keyboardMap` takes `DayKeysRecord[]`. `StatsPage` uses `loadDayKeys`. `loadChapterOffsets` walks the `offsets` index with `openKeyCursor`, so it never loads key logs, and now returns only chapters that have an offset (`BookPage` and `library.ts` ignored the others anyway).
- Training: `typing.ts` calls `loadTrainingNeeds()` after a saved flush that marks a pause (chapter end, idle, hidden or blur), so the in-memory cache is ready before the stats page opens.
- Tests: stats 21/21, views 19/19, storage 13/13, storage.idb 9/9 (new offsets test), rebuild 4/4 (now also compares `dayKeys` live versus rebuilt), backup 11/11, chapters 3/3, library 4/4. `tsc` and `svelte-check` are clean.

## Option 2 timing (1M chars, fake IndexedDB, old and new in the same run)
The machine was about 3 times slower than in earlier runs: sessions took 59 ms against 20.5 ms. Another Claude session kept running `scripts/screenshots.ts`, and CPU steal was about 33 %. Only same-run ratios mean anything.
- Key map: `dayKeys` takes 173.8 ms, against 282.1 ms for the old per-key day records (9783 records). 1.6 times faster.
- Chapter rows: the index takes 5.8 ms, against 302.6 ms for whole progress records. About 50 times faster.
- Training: 0.2 ms cached. The 344 ms cold cost moved to the pause after typing.

## Real-browser attempt failed
- Port 5199 belongs to `scripts/screenshots.ts` in another session, which starts and stops Vite there; my browser build lost its state when that server went away. Port 5287 needs `--bypass-lock`, since Vite allows one dev process per project.
- On 5287, IndexedDB commits took 3 ms to 3.8 s, and each save took about 12 s even without the large progress record. Browser numbers would not be comparable.
- The Node export route (`s8-bench/export.ts` plus `serve.mjs`, for `importBackup` in the browser) ran out of memory at the 2 GB heap. The VM has 4 GB of RAM with about 1.9 GB free.
- The test databases on ports 5199 and 5287 were deleted, and the server on port 5287 was stopped.

## Browser timing with a bundled bench (no Vite)
- `s8-bench/browser-bench.ts` is bundled with `npx rolldown … --format esm` into `bundle.js`. It is served by `s8-bench/serve.mjs` on 127.0.0.1:5290, so no Vite process, lock or shared `node_modules/.vite` cache is touched while the other instance runs.
- Root cause of the slow browser builds: the whole VM, `/tmp` included, is on virtiofs. The browser profile lives in `/tmp/puppeteer_dev_chrome_profile-*`. In the current Chrome 159 instance, 2,000 plain puts in one transaction take 13.4 s, and an app save takes 13–15 s. The same puts take 204 ms in an isolated (in-memory) context. The fast first run (0.6 s per save) came from an earlier browser instance.
- The in-memory context hit `QuotaExceededError` at 710k chars (259 days), even with the full progress record written only at chapter end. The figures below come from that history.
- Results, median of 5: sessions 112.2 ms (unchanged code, used as yardstick), `dayKeys` key map 90.4 ms, daily 32.1 ms, chapter offsets 7.1 ms plus chapter stats 8.9 ms, session chart 1.6 ms. Training: 4.8 ms cached, 1052 ms cold; the cold cost now runs at the pause after typing.
- Against the yardstick (first healthy run: sessions 17 ms, key map 49 ms, chapter rows 55 ms), the key map dropped from 2.9 to 0.8 times the sessions time. That is about 3.6 times faster, so about 14 ms on a healthy machine, or 19 ms scaled to 365 days. Chapter rows dropped from 3.2 to 0.14 times, about 20 times faster. Both are estimates; absolute numbers this session are about 6 times slower.
- Cleaned up: the in-memory context was closed, the 5290 origin database was deleted (usage 4 KB), and the static server was stopped.

## Remains
- S8.2 is done: the absolute timing is in "S8.2 absolute timing" below, and the cold training read is warmed at page load.

## Restore speed (backup import)
- Question: why does restoring a 3-month backup (108,904 dayUnits) take 162 s?
- Bench: `~/temp/<project>/restore-bench/bench.ts`, bundled with rolldown and served by `serve.mjs` on 127.0.0.1:5291. It builds a v7 fixture with 108,875 synthetic dayUnits (65 days × 1,675). The gzipped file is 0.9 MB.
- Chrome, profile on virtiofs disk / in-memory isolated context:
  - encodeBackup: 5,965 / 6,203 ms. decodeBackup: 277 / 278 ms.
  - Raw `add` of every record in one transaction: 29,170 / 3,091 ms with the day index, 27,799 / 2,486 ms without it. Strict durability: 29,795 / 3,046 ms.
  - The same data packed as one record per day (65 records): 2,152 / 1,909 ms.
  - importBackup until confirm (decode, staging write, read back, validate): 31,664 / 6,375 ms. After confirm (main write): 30,050 / 3,216 ms.
  - exportBackup: 7,955 / 9,449 ms.
- Findings:
  - Restore writes every record twice: into the staging DB, then into the main DB. Each pass costs as much as one raw add of all records.
  - Cost is per record. The index and durability barely matter. IndexedDB has no bulk put; one transaction with many `add` calls is already the bulk path.
  - Packing records per day writes about 14× faster on disk.
  - Encode is slow because `toJsonValue` awaits every nested value, about 4.4M awaits for the histograms. This is not yet verified by a sync version.
- Options:
  1. Done (user choice): `toJsonValue` (`src/store/backup.ts`) walks synchronously; only Blob reads are awaited. The file format is unchanged.
  2. Done (user choice): `upgradeStores` skips the staging DB when the backup schema equals `DB_VERSION`, every store is known (and present when `complete`), and each store passes `exportOrder`. `exportOrder` requires valid keys, strictly ascending, matching the key path, as `readStores` exports them. Anything else, such as an unsorted hand-made file, still goes through staging and gets its error messages. Older backups still go through `migrations`.
  3. Schema v8: pack dayUnits per day or per (day, order). This means a migration, a fixture, and changes to the flush merge and to `loadDayUnits`.
  4. Show restore progress.
- Cleanup: both pages were closed, the `zen-type` database on 5291 was deleted, and the server was stopped.
- Test: a new test in `backup.idb.test.ts` imports the current fixture with duplicate books, duplicate units, a mismatched key, a missing store and an invalid key; each is still rejected before the prompt. Reversed units and the plain fixture still import. Scratch `restore-bench/staging-check.ts` counts staging opens: 0 in export order, 2 when reversed. Results: backup.idb 12/12, storage.idb 9/9, `tsc` clean.
- After the change, in-memory isolated context: encode 6,203 to 515 ms; import until confirm 6,375 to 740 ms; whole import 9.6 to 3.9 s; export 9,449 to 3,413 ms. The first rerun showed no import gain because the synthetic records were not in key order; the bench now sorts them.
- Headless Chrome with its profile on tmpfs (`/dev/shm`), driven by `s8-bench/shm-run.ts restore` (playwright-core): raw add 5,597 ms, packed per day 298 ms (19× fewer ms), import until confirm 908 ms, main write 6,252 ms, export 1,653 ms. The main write is now the whole cost; only fewer records (option 3, schema v8) cut it further.

## S8.2 absolute timing (tmpfs Chrome)
- `s8-bench/shm-run.ts s8` runs `browser-bench.ts` in headless Chrome with the profile in `/dev/shm`. The book text is repeated twice, because Pride and Prejudice has about 700k chars and the Engine rejects a chapter past the end. This explains the earlier stop near 700k chars, not only quota.
- 1M chars, 365 days, build 179 s. Values are first / median of 5 / max, in ms:
  - training + combinations: 89.2 / 0.3 / 0.4. The first read is cold.
  - sessions + progressPoints: 21.9 / 19.6 / 20.3.
  - dayKeys + keyboardMap: 46.7 / 24.2 / 25.3 (365 day records).
  - daily + activityDays: 8.8 / 4.0 / 11.8.
  - chapter offsets + rows: 3.6 / 2.3 / 2.5 (50 offsets).
  - last session + chart: 0.4 / 0.2 / 0.2.
- Every query is under 50 ms, except the cold training read (89 ms). That read happens on the first stats or training open after a page load, before any typing pause has warmed the cache.
- Profile and servers removed afterwards; `/dev/shm` is empty.

## Training warm-up at page load (user choice)
- `src/ui/typing.ts`: at module load, `requestIdleCallback(warmTraining, { timeout: 5000 })` calls `loadTrainingNeeds`, so the first stats open finds the cache. Browsers without `requestIdleCallback` (Safari) use `setTimeout(…, 1000)`.
- Checked: `tsc` clean. The app on a Vite server on port 5288 (isolated context) loads with no new console errors; the only 404s are two missing book covers (`pride-and-prejudice-demo.jpg`, `bozena-nemcova-babicka.jpg`). That check used an empty database, so it does not show the cold-versus-warm gain; the 89 ms cold figure comes from the tmpfs bench above.
