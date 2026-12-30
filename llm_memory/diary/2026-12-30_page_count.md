# 2026-12-30 Library page count (U6.19)

## Done
- `BookCard.svelte`: meta line "# pages" (plural; user dropped "About", the approximation can go to the FAQ if needed), pages = round(characters / `PAGE_CHARS`), at least 1. Shared card, so home shows it too.
- `BookEntry.characters` (`src/ui/library.ts`). Built-in books take `characters` from `catalog.json`. Uploads: `listStoredBooks` sums chapter `end - start` (same as BookPage).
- Translations filled in cs, sk, pl, de, fr, es. Old "About # page" entries are now obsolete (`#~`) in the catalogs.

- Decision: no FAQ entry on page length; added, then removed as unimportant (user). Landing template and catalogs back to their committed state.

## State
- `npx tsc --noEmit` clean, `svelte-check` 0 errors, `library.test.ts` 4/4.
- Browser (sk locale): Alice 141484 chars shows "Asi 79 strán"; layout fine.

## Limits
- Uploads stored as raw HTML (old format) have no count; parsing them on every library load costs too much.
- `#` in plural shows numbers without thousands separator ("1086"), unlike BookPage `toLocaleString`.
