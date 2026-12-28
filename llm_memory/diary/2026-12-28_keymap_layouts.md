# 2026-12-28 Keyboard map layers, layouts and keys table (U12.6)

## Done
- `src/ui/keyboard.ts` rewritten: layout tables per language (en, cs, sk, de, fr, es) for desktop, a French Mac override, touch letter rows (Android), and iOS German with umlaut keys. `keyboardRows(language, platform)` gives `{base, shift}` caps; Enter is `\n`, Space `' '`. `detectPlatform(agent, touchPoints)` checks Android and iPadOS before Linux and Mac. Dropped `KEYBOARD_ROWS` and `layoutLabels` (navigator.keyboard); nothing else used them.
- `src/store/views.ts`: `charKeyMap(dayUnits order 1)` reuses `keyboardMap`; `sortKeys(keys, column, descending, minPresses)`.
- `StatsPage.svelte`: loads `loadDayUnits(from, to, 1)` instead of `loadDayKeys`. Controls: Map/Table, Speed/Slips, Lowercase/Uppercase. Layout and Platform selects sit in the aside. The pick persists in localStorage `zen-type:keymap-layout`. The default comes from the `keyboard` setting (or the app language) plus the detected platform. The table has sortable Key, Presses, Median time and Accuracy columns, plus a "20+ presses / All keys" filter. The hidden screen reader table stays in map mode.
- CSS: keys show the real char (`text-transform: none`, except Enter and Space); touch layouts center rows and use an 11-key unit.
- 16 new strings translated in cs, sk, de, fr, es.
- Tests: `src/ui/keyboard.test.ts` (every layout has 26 letters in both cases once, desktop row counts, platform detection), plus a views test for `charKeyMap` and `sortKeys`. 22 pass. `tsc` is clean.
- Visual check: scratch script `~/temp/-home-mirec-Documents-Praca-python-marathype-web/keymap/shot.ts` runs vite on 5199 with a copy of the seeded profile in `/tmp/keymap-profile`. Shots look right: desktop US, desktop SK uppercase, Android SK, table, and 400 px mobile.

## Warnings
- Physical key stats (`dayKeys`) are still recorded, but the UI no longer reads them.
- Layout tables were written from memory. Mac tables other than French, Linux xkb details (SK/CZ key next to left Shift), and Gboard CZ/SK accent rows are unverified.
- The map shades a char's stats wherever the layout puts it. With a wrong layout, keys show the wrong chars. That is why the picker exists.
- Median times come from latency buckets, so the table has many ties.

## Follow-up: three key layers
- The user asked for All / Small / Big, with All as the default. `keyLayer` replaces `shifted` in `StatsPage.svelte`.
- In All mode, `capKeys` maps each Shift char to its base char and runs `charKeyMap`. Each key sums both chars, and the shades rank the merged keys.
- Labels in All mode: a letter shows its capital. Other keys show the Shift char stacked above the base char (`.keymap__key--two`). Screenshots of US and DE in All mode look right.
- "All" reuses the existing msgid (sk "Všetko", es "Todos", fr "Tous"), so its gender does not match "keys" in es and fr. Small and Big are translated in all 5 languages.
