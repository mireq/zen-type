# 2026-12-30 Upload quick fixes (B10.3)

## Decision
- User: fixes only in the review dialog, before the book is added. No remap, no progress re-keying.

## Done
- `src/book/fixes.ts`: `skipParagraph`, `mergeWithNext`, `splitAt` on a parsed book; return new book HTML. Paragraph index = text line index in the chapter (scene breaks `<hr>` not counted). Scene breaks at chapter edges or doubled are dropped; empty chapters are dropped.
- Split title: heading text when the paragraph is `h1`–`h6`, else a 40-char excerpt with `metadataTitle` true.
- `src/book/fixes.test.ts`: 4 tests, pass.
- `src/ui/upload.ts`: review dialog chapters are `<details>`; paragraph list fills on open; buttons "New chapter", "Skip", "Merge with next chapter". Each fix re-parses and re-lints, re-renders, reopens the chapter and focuses its summary. Errors show in a `role="alert"` paragraph. `addBook` saves the fixed HTML; the id comes from the fixed textHash.
- Fixed pre-existing untranslated dialog labels: Errors, Warnings, Chapters, Cancel, Add book.
- Styles in `src/style.css` under `#review-body`.
- Translations for cs, de, es, fr, pl, sk. `npx wuchale check` clean. `npx tsc --noEmit` clean.
- Browser check (Slovak UI, isolated context): skip, split, add book; book page shows 2 chapters.

## Findings
- Wuchale vanilla adapter loads `_w_runtime_` only in a top-level function that has a text in its own statements (`initReactive` returns null for nested functions). Texts only in nested arrows throw `_w_runtime_ is not defined`. Fix: keep one text (`mergeLabel`) directly in `review`.

## Limits
- The cleaner's merged chapter title (for example "A, B, C") stays after a split; the user cannot rename chapters.
- A fixed upload gets a new id; re-uploading the same file without the same fixes adds another copy.
- Fix error messages from `fixes.ts` are not in Wuchale (programming errors only).
- PDF page map after skipping a long paragraph relies on the resync window in `pdfPageMap`; not tested.
