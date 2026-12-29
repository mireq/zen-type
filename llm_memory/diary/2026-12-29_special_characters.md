# Special characters, 2026-12-29

## Request

Add Latin stand-ins for common national alphabets where the replacement is simple. Stop reporting special characters; report only bad encoding found by the agent. Scan staging and current books and fix what needs fixing.

## Code changes

- `src/engine/typing-map.json`: appended full Cyrillic (Russian, Ukrainian, Belarusian, Serbian, Macedonian, Bulgarian, pre-1918 ѣ ѳ ѵ), Icelandic þ ð, ŋ, ĳ, Croatian digraph letters ǆ ǉ ǌ ǳ, ŉ, ĸ, ə, ƒ, ẞ, modifier apostrophes ʹ ʺ ʻ ʼ. Engine limit: alternatives at most 3 chars, so щ is `sch`/`sht` (no `shch`).
- `src/engine/accents.ts`: `STROKE_LETTERS` gained ı ŧ Ŧ ŀ Ŀ (they follow the accent setting, like ø ł). `accentedLetters` is exported.
- Lint (`src/book/lint.ts`, `python/lint.py`): "unmapped letter" now fires only for letters with no typing path (not keyboard, not map, not accent base). Python keeps a copy of the accent ranges and stroke letters. Review app uses the same `typable_letters`, so its line flags and `mapped` string follow.
- `scripts/review-prompt.md`: accented letters, foreign alphabets and symbols are not issues; report only bad encoding (`Ã©`, `â€™`, `�`), fix as an edit when the source has the right char.
- Tests updated: `src/book/lint.test.ts`, `python/cleaner_test.py`. Golden snapshots updated (22 files, only `unmapped letter` lines removed).

## Scan

Script: `~/temp/-home-mirec-Documents-Praca-python-marathype-web/special-chars/scan.py` (lint unmapped plus a mojibake regex).

- Current books (`public/books`, 28): no findings.
- Staging (`fixtures/staging/epub`, 182 EPUBs, existing overrides): 2 findings.
  - anna-karenina-de-2: source has `da߫` (U+07EB) for `daß`, 2 times. New override `overrides/anna-karenina-de-2.json` with two replaces.
  - tale-of-two-cities-de: `☞` in publisher ads after `Ende.` at the book end. New override `overrides/tale-of-two-cities-de.json` skips the imprint line and ads; diff is one contiguous removal of 78 lines at the end. A broader `hr.full ~ *` also dropped part headings, so not used.
- Both rerun with 0 lint errors.

## Checks

- `node --test src/book/lint.test.ts src/engine/*.test.ts`: 54 pass.
- `python -m unittest cleaner_test review_app_test`: 36 OK.
- `npx tsc --noEmit`: clean.

## Remaining

- tale-of-two-cities-de still has printer imprints and volume title pages between parts (pre-existing, not characters).
- `overrides/` is gitignored, like the other overrides.
