# 2026-12-30 Paste text (U6.20)

## Done
- `src/ui/EpubImport.svelte`: non-dropzone mode adds a "Paste text" button and a dialog (optional title, required text). Submit builds `new File([text], '<title>.txt', { type: 'text/plain' })` and calls the existing `addBook`, so cleaning, lint review and storage match a TXT upload. After accept, it routes to `typing` chapter 0, not the book page.
- Default title "Pasted text" is translated; the book id hashes only the text, so the title does not change the id. Same text pasted again reuses its id and progress.
- Cancel has `formnovalidate`, so it closes with an empty required textarea.
- Shows on home and library head (both use `EpubImport` without `dropzone`); the Uploaded-shelf dropzone stays file-only.
- Translations filled for cs, sk, de, fr, es, pl.

## Checks
- `npx tsc --noEmit` and `svelte-check`: 0 errors.
- Browser (dev server, sk locale): home dialog opens, paste then review then accept opens `#/book/upload:<hash>/1` with the text. Library button opens, Cancel closes.

## Unchecked
- Mobile layout of the extra button in the page head.
- Three 404s in the console on the library page; not traced, likely unrelated.
- Test book stays in the DevTools browser profile's IndexedDB.
