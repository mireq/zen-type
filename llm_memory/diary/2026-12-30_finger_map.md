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

## Follow-up: on-screen keyboard while typing (U20.3)
- New setting `showKeyboard` ("On-screen keyboard", group `input`, default off). It sits in the Typing tab of the settings panel, after ASCII stand-ins, as a `VisibilityField` without a preview sample. The label is translated in cs, sk, de, fr, es and pl; Wuchale added no other entries.
- `src/ui/keyboard.ts`: `pickedLayout(keyboardSetting)` and `LAYOUT_STORAGE_KEY` moved there from `StatsPage.svelte`, so the stats map and the typing keyboard share the picked layout. `keyForChar(rows, char)` finds the key for a book char: the char itself (base or Shift), then its first ASCII stand-in from `typing-map.json`, then the letter without its accent (NFD). For example, `„` maps to the 2 key on German and `€` to E.
- `src/ui/typing.ts`: `#keyboard-guide` sits between the text and the footer, in the page's flex column, so the text area shrinks and the reader's ResizeObserver lays it out again. `updateKeyboardGuide()` runs at the end of `updateLiveAids()`, which runs after every input batch and every settings change. It reads the picked layout on every call, because the stats page can change it while the typing module stays loaded. It redraws the keys only when the layout changes, and moves the `keymap__key--next` class only when the next key changes. Letters show the layout's capital, not CSS uppercase, because CSS would turn ß into SS. Enter shows ↵. The keyboard is hidden in reader mode.
- `src/style.css`: `.keyboard-guide` reuses the stats `.keymap` styles at a smaller width (32rem, or 24rem for touch layouts). Each finger gets one tint shared by both hands, mixed into `--color-surface` so it follows the theme. The thumbs keep the plain key color. The next key uses the primary color. Below 500 px height the keyboard is hidden.
- Checks: `node --test src/settings/*.test.ts src/ui/keyboard.test.ts` gives 21 passing tests, including a new `keyForChar` test. `tsc` and `svelte-check` are clean. Screenshots from the scratch script `~/temp/-home-mirec-Documents-Praca-python-marathype-web/keyboard-guide/shot.ts` (seeded profile copy, vite on 5199) cover US desktop, German Android, German desktop in the dark theme and a 400 px mobile view. They looked right after the ß fix.

## Known limits (first version, superseded below)
- Shift was not shown. A capital or a Shift char lit only its key, because the layout rows had no Shift keys.
- Touch layouts got no hand colors, because every key there is a thumb.
- No preview sample in the settings panel.

## Rework: hands and key combinations, like typing course sites (U20.3)
The user asked for a much more advanced keyboard that shows the hands, the keys and the key combinations, in the manner of TypingClub. The drawing is original; nothing is copied from that site.

- `src/ui/keyboard.ts`: `KeyCap` gained `altgr`, `altgrShift` and `dead`. The `ALTGR` table holds the common AltGr chars of the Windows layouts for cs, sk, de, fr, es and pl as base-char/AltGr-char pairs; Linux reuses it, and Mac has none. The `DEAD` table lists the dead chars per language (de `^´\``, cs `´ˇ¨`, sk `´ˇ`, fr `^¨~\``, es `` `^´¨~ ``). New desktop layout `pl` (Polish programmer): US keys with ą ć ę ł ń ó ś ź ż on AltGr, and their capitals with Shift plus AltGr. `keyForChar` is gone; its job moved to `keyStrokes`.
- New `src/ui/keyboard-guide.ts`:
	- `guideLayout(language, platform)` places every key in key units. Desktop boards are 15 units wide with Backspace, Tab, Caps Lock, both Shifts, Enter and a bottom row of Ctrl, Meta, Alt, Space, AltGr, Meta, Menu and Ctrl. The left Shift takes what the ISO or ANSI bottom row leaves. Touch boards are 11 units wide with centered rows, Shift and Backspace beside the bottom letter row, and Space.
	- `keyStrokes(layout, char)` returns the chords for a char, in order. The first match wins: the char's own key, with the fewest modifiers first (base, Shift, AltGr, Shift plus AltGr). Then a dead mark alone (the dead key, then Space). Then a dead key followed by the letter, found through the NFD combining mark. Then the first stand-in from `typing-map.json`, one chord per char (… gives three dots). Last, the letter without its accent. Shift comes from the other hand than the key; touch layouts have a single Shift.
	- `KeyboardGuide` draws an SVG in three layers: key backgrounds tinted by finger, translucent hands, then labels, so a finger never hides a char. Each hand is a palm rectangle plus one round-capped line per finger, from a knuckle below the home key to the fingertip. An outline layer under the fill layer joins them into one silhouette. Fingers rest on ASDF/JKL; and on Space. For the current chord, each key's finger reaches to that key's center and turns the primary color. Keys of the current chord are filled with the primary color. Keys of later chords get a dashed outline. Multi-step chars get a numbered badge per key, or "×N" when one key repeats. A `keydown` with `key === 'Dead'` on `#input` advances to the next step, because a dead key types nothing until its letter.
- `src/ui/typing.ts` only calls `setLayout` and `show(char, cursor)`. A repeated call with the same cursor keeps the dead-key step.
- `src/style.css`: the old `.keymap`-based guide rules were replaced by `.keyboard-guide__*` SVG styles. The finger hues are variables (`--pinky-hue` and the others). Keys use 32% of the hue, and the fingers a stronger 55%, so a finger and its keys match.
- Labels: a letter shows its capital, and other keys show the Shift char above the base char with the AltGr char at the bottom right. Modifiers use symbols (⌫ ⇥ ⇪ ⇧ ↵) or Ctrl/Alt/AltGr. German boards show Strg, and the right Alt says Alt when the layout has no AltGr chars. Mac shows ⌃ ⌥ ⌘. No new UI strings.
- Checks: `node --test src/ui/keyboard-guide.test.ts src/ui/keyboard.test.ts src/settings/settings.test.ts` gives 23 passing tests. The tests cover row geometry for every layout and platform, Shift sides, AltGr, Shift plus AltGr in Polish, dead keys in de, cs and fr, stand-ins and accent fallback. `tsc` and `svelte-check` are clean. The screenshots from `~/temp/-home-mirec-Documents-Praca-python-marathype-web/keyboard-guide/shot.ts` cover US desktop with Shift plus C, German desktop in the dark theme, German Android with Shift plus A, a 400 px mobile view, and probes for é (´ then E) and … (×3 on the dot key). They look right.
- Pitfall: iterating keys before levels picked the French AltGr `^` on the 9 key ahead of the dead `^` key next to P. Levels now come first.

## Hand drawing redone
The user called the hands "very very ugly" next to TypingClub. The first hands were round-capped stroke lines on a rounded rectangle, and they stretched like rubber on far reaches.

- `fingerOutline(knuckle, tip, baseWidth, padWidth)` builds each finger as a tapered path. The sides are quadratic curves that are slightly fuller at the middle joint, and the pad is a round arc that reaches a little past the key center. The path is open at the knuckle, so no line crosses the palm there. It also returns a nail (an ellipse rotated along the finger) and a joint crease line.
- `palmOutline(knuckles, inward, bottom)` runs from the wrist up the outer edge, along the knuckles with dipping webs between the fingers, then down the inner edge with the ball of the thumb. The palm runs past the bottom of the viewBox.
- Draw order per hand: thumb, palm, then the four fingers. The palm covers the thumb's root, and the fingers cover the palm's top edge. The thumb root sits low in the palm, and the thumb slants toward Space; `THUMB_SPREAD` is now .75.
- Knuckles sit 1.45 to 1.82 key units below the home keys. The middle finger is longest and the pinky shortest. The palms now mostly cover the Space row, and the fingers are long and slim.
- Reaching: each hand is a `<g>` with a translate. `handFollow(reach)` moves the hand by a share of the reach that grows with distance (12% plus 12% per key unit, at most 60%), at 60% of that vertically. The finger covers the rest, so far keys move the hand instead of stretching the finger. Thumbs never move the hand.
- CSS: the hands are light (`--color-surface` mixed with white), slightly see-through and thinly outlined. Each nail wears its finger's hue at 60%. The active finger gets a primary tint and outline, and its nail turns the primary color. The old line and outline-group rules are gone.
- Checks: `tsc`, `svelte-check` and 23 tests are clean. I looked at enlarged crops of US desktop with Shift plus C, the German dead-key probe in the dark theme, and the 400 px mobile view. The dark theme hands are gray and read as hands, but they are less pleasant than the light ones.

## Known limits
- The AltGr and dead-key tables were written from memory. Mac has no Option layer, so Mac users see stand-ins or plain letters for those chars. French and Spanish AltGr chars that are dead on some systems (`~`, `` ` ``, `^`) are all treated as dead.
- Dead-key stepping relies on the `Dead` keydown. It was not checked with real dead keys in Firefox, Safari or a Linux compose setup.
- Touch layouts have no hands and no long-press hint for accented letters; they show the base letter.
- On a 400 px screen the labels are small. The keyboard hides below 500 px of height.
