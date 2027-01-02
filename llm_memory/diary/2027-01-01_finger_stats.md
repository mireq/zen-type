# 2027-01-01 Finger statistics (U12.12)

## What was done
- `src/ui/keyboard.ts`: new `fingerStats(charDays, rows)`. It maps every char of the layout (base, Shift, AltGr and Shift+AltGr) to the finger of its key, renames each order-1 day unit to that finger, and reuses `charKeyMap` from `store/views.ts`, so presses, median time (with the same Tukey fences) and error rate are computed exactly like the per-key statistics. It returns the fingers the layout uses, in `FINGERS` order (left pinky to right pinky); a finger without presses has `key: undefined`.
- A Shift or AltGr char counts for the finger that presses its key, not for the finger holding the modifier.
- `src/ui/StatsPage.svelte`: in the keyboard map view, a "Fingers" table (Finger, Presses, Median time, Accuracy) sits under the map, in the same card. It follows the layout and platform picker, so touch layouts show only the two thumbs. The table view of keys is unchanged.
- Translations: 12 new entries (ten finger names, "Finger", "Fingers") filled in sk, cs, de, fr, es and pl.

## State
- `node --test src/ui/keyboard.test.ts`: 4 pass, including a new finger test (Shift char summed with its base key, untyped finger, touch thumbs).
- `npx tsc --noEmit` and `svelte-check` are clean.
- Checked in Chrome on the dev server with a fresh profile: typed one sentence, the Slovak table showed nine fingers with counts and accuracy, layout looks right under the map.

## Limitations
- Chars typed through a dead key (an accent key, then the letter) and chars that are not on the picked layout count for no finger. The shortcut comment in `fingerStats` names the upgrade path: use the U20.3 key combinations.
- The finger map inherits the U12.6 warning that layout tables were written from memory.
