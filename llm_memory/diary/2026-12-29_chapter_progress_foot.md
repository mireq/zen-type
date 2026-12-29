# 2026-12-29 Chapter progress in the page foot (U13.9)

## Done
- `src/ui/typing.ts`: `.meter` (`#chapter-meter`) moved from `.typing__bar` to the first child of `.book-page__foot`; `#chapter-progress` sits right after `#chapter-number`. IDs unchanged, so `reader.ts` and the browser checks still find them.
- `src/style.css`: removed top-bar meter rules (desktop width, 47rem container order, max-height 500px hide, focus-mode list). The foot meter is absolute over the foot's top rule (3px, centered on the 1px rule, `z-index: 1` so the hint overlay does not cover it). `#previous-page`/`#next-page` take auto margins, so chapter button and percent cluster in the middle; percent has the chapter button's `--space-1` inline padding. Hide rules: `[data-show-chapter-progress="false"]` and `.book-page:has(.preview)`.
- `src/ambience/windows.css`: meter becomes a sunken status-bar pane (`flex: 0 1 10rem`) after the hint; percent is a pane; page-button auto margins reset.
- `src/ambience/macintosh.css`: rules are transparent there, so the meter gets a dotted 1px track.
- `src/ui/samples.ts`: settings sample for Chapter progress shows the meter below the text.

## State
- Screenshots checked: default 1200px and 500px (Chrome minimum), Windows, Macintosh, hint overlay shown, preview page (chapter button and "Back to typing" now cluster centered instead of spread).
- `npx tsc --noEmit` clean.
- `node scripts/pagination.check.ts`: progress asserts (lines 305, 362) pass; fails later at line 376, clicking `.typing__menu a[href="#/library"]` while the settings panel is open: the bar is under the 47rem container width, so nav links are hidden. Not caused by this change (container query untouched); not verified against a clean tree.

## Warnings
- Narrow screens with live stats on: before the first keystroke the second bar row is blank, because `#live-aids` reserves its space with `visibility: hidden`. The meter used to fill that row.
