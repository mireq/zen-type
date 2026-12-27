# 2026-12-27 Configurable F2 read-aloud (U7.10)

## Done
- Setting `readAhead` (group input, choice): `sentence` (default), `1`, `2`, `3`, `5`, `10`. No settings version bump: an addition.
- `src/reader/reader.ts`: `sentenceAt` replaced by `textAhead(text, offset, words, locale)`. It reads only untyped text from the cursor, within the paragraph. It starts at the start of the word under the cursor, so a half-typed word is spoken whole. A word count may cross sentence ends; it stops at the paragraph end.
- Behavior change: the default used to read the whole current sentence, typed part too. Now it reads the rest of the sentence.
- Reader gets the setting through a new `readAhead` option; `typing.ts` passes `settings.values.readAhead`.
- Settings panel: "F2 reads" select with a help popover after Accents. Word counts use `plural('# word', '# words')`.
- Keyboard hint text changed to "F2 reads the text ahead of the cursor." Translated in cs, de, es, fr, sk.

- "Screen reader" heading above the select, so other users know they can skip it. Decision: always shown; a page cannot detect a screen reader (user, 2026-12-27). Translated in all locales.
- Moved the "Screen reader" section to the Appearance tab, below the Text section (user, 2026-12-27). Registry group is now `text`.

## State
- `src/reader/reader.test.ts` (new): 3 tests pass. `npx tsc --noEmit` clean. `vite build` passes. `settings.test.ts` passes.

## Not checked
- Real screen reader output, and the select in the running app.
