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

## Remains
- S8.2: time the key map, training and word queries in a real browser. Use a separate dev-server port, so the test history does not mix with real data. Then speed up queries over 50 ms (for example, per-day `getAll` instead of the cursor).
