# 2026-12-28 Non-English books (B8)

## Change
- New `src/engine/keyboard-letters.json`: per language (en, cs, sk, de, fr, es), the lowercase accented letters of its standard keyboard. Moved out of `accents.ts` (`KEYBOARD_ACCENTS` now reads it) so the Python lint shares the same table.
- B8.1 lint: `findUnmappedLetters` (TS) and `lint_book` (Python, `typable_letters(language)`) skip letters of the book language's keyboard, upper and lower case. Language = primary subtag of `book.language` / `<article lang>`. Review app: `line_lint` and `chapter_hunks` take `typable`; `model.mapped` includes them, so the page no longer marks é in a French book.
- B8.1 stand-ins in `typing-map.json`: `‹ ›` to `'`, `¡` to `!`, `¿` to `?`, `ª` to `a`. « » to `"` existed already.
- B8.2 setting `keyboard` (group `input`, default `app`, choices `app en cs sk de fr es`). `app` follows the app language; replaces the E4.6 shortcut "keyboard language = app language". `typing.ts` recompiles alternatives on change.
- Settings panel: "Keyboard" select above "Accents"; language names via `Intl.DisplayNames` in the app locale. "App language only" renamed "Keyboard language only"; help popover lists the chosen keyboard's letters. Translated cs, sk, de, fr, es.
- Python test symlinks add `keyboard-letters.json` (review_app_test, refine_test).

## State
- Node: lint, accents, settings tests 29/29; engine 38/38; golden corpus 34/34. `npx tsc --noEmit`, `svelte-check` clean.
- Python: `cleaner_test.OverrideReplaceTest`, `review_app_test`, `refine_test` 20/20.
- New tests: lint skips fr letters and accepts new stand-ins; settings `keyboard` choices equal the JSON languages; Python lint parity for the fr case.

## Warnings
- Not checked in the browser: Keyboard select, help popover update, typing with another keyboard.
- Typable set is letters only. Layout-specific symbols (¿ on a Spanish keyboard) need no table: the original char is always accepted.
- Adding a keyboard language needs both `keyboard-letters.json` and the `keyboard` choices; the accents test catches a mismatch.
