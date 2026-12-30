# 2026-12-30 Finger map per layout and platform (U20.2)

## Done
- `src/ui/keyboard.ts`: `KeyCap` has a new `finger` field. `FINGERS` lists the ten fingers from left to right, and `Finger` is its type. `keyboardRows` fills the field for every layout and platform.
- Desktop (Windows, Linux, macOS): the finger depends only on the physical column, so every language shares one table (`COLUMN_FINGERS`). The number row is shifted by one column, because it sits half a key to the left. The bottom row is shifted by the number of keys beyond 10, which covers the extra ISO key left of the first letter (`<>` in German, `\|` in Czech). Columns beyond the table go to the right pinky. Enter is the right pinky.
- Index finger split: 5 is the left index and 6 is the right index, matching T/Y, G/H and B/N.
- Touch (Android, iOS): each key takes the thumb of the hand that types the same letter on the Windows table for that language. For example, iOS German ü and ö are right thumb.
- Space is the right thumb on every platform. Either thumb can press it, and the stats do not record which one did.
- Tests: `src/ui/keyboard.test.ts` gained a finger test. It checks home row and index columns on every language and platform, plus number row, ISO, AZERTY Mac and iOS German cases. 3 tests pass and `tsc` is clean.

## Notes
- `StatsPage.svelte` is unchanged; it ignores the new field.
- U12.12 (finger statistics) and U20.3 (on-screen keyboard) can read `cap.finger` straight from `keyboardRows`.
- The finger map inherits the U12.6 warning: the layout tables were written from memory, so the fingers are only as right as the char positions.
