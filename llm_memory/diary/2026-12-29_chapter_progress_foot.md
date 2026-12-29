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
- Narrow screens with live stats on: before the first keystroke the second bar row is blank, because `#live-aids` reserves its space with `visibility: hidden`. The meter used to fill that row. Fixed in the follow-up below.

## Follow-up (same day)
- Pagination check: it fails at `scripts/pagination.check.ts:376` on fb6f2dc too, run in a worktree with `node_modules`, `src/fonts` and `public/books` symlinked. The check clicks the Books link while the settings panel is open, and the bar is then under 47rem, so the link is hidden. The failure was there before this change. The check is not fixed.
- Session line on Home: clicking a menu link blurs the input first, and the pause writes the summary while `typingShown` is still true. `showRoute` cleared the line only when coming from a non-typing screen. Now it always clears the line after the blur block (`src/ui/typing.ts`). The summary no longer appears on the first page after leaving typing.
- Percent: no own color; it inherits the foot's muted ink, like the chapter button.
- Live statistics: the 47rem container rules that forced them into a second row are gone. Down to 42rem they share row 1. Below 42rem they float (`position: absolute`) under the page head, `--space-3` below the rule, with their right edge on the text edge. `--bar-inset` (space-5 below 600px, space-8 by default) gives the right offset. With `#book-position` shown they move below it. On short screens (max-height 500px) they stay static in the bar, where the title is hidden. Measured: right edges match the head (475/475 at 500px), with a 12px gap below the rule.
- Windows and Macintosh: only `#live-aids { position: static }`, by the user's decision that those ambiences are separate designs. Mac at 500px overflows the menu bar (stats 305px plus icons 140px). It did so before the change too (checked on fb6f2dc).
- Pagination check fixed: it closes the settings panel before it clicks Books (line 376). `node scripts/pagination.check.ts` now passes (exit 0).
- 360px (emulated mobile, Slovak): the tags' right edge is at 342px, the same as the head's, and they sit 12px below the head rule. The foot fits: ‹ at 18px, › ends at 342px, chapter label and 40% in the middle. The bar title starts at 20px, but the text starts at 18px, because `--bar-inset` (space-5) differs from `--page-gutter` (5vw). That difference was there before.
- Shortcut: the float offset assumes the text fills the width minus the gutters (default line width).

## U13.10 Scroll box shows chapter progress (same day)
- `src/reader/reader.ts`: `render` also writes `--chapter-progress` on `.typing__page` (found with `closest`, optional because `pagination.check.ts` mounts the reader without the page). `#chapter-meter` still gets `--value`, because `reader.bench.ts`, `input.check.ts` and `offline.check.ts` read it.
- `src/style.css`: `@property --chapter-progress` with `inherits: false`, so a keystroke restyles only the page, not the text below it. `[data-show-chapter-progress="false"] .typing__page` forces 0 with `!important`, which beats the inline value: with the setting off, the scroll box stays at the top.
- `windows.css`: the meter pane and its block fill are removed, the meter is `display: none`, and the percent pane stays. The scroll box offset is `calc(18px + (100% - 34px - var(--status-bar-height)) * p)`. A percent in `background-position` means the page height minus the image height.
- `macintosh.css`: the dotted meter track is removed, and the meter is hidden. The offset is `calc(30px + (100% - 90px) * p)`, overlapping the 2px borders of both arrows.
- Checked in Chrome (1050x861): at p=1 the Windows box ends on the down arrow, and the Mac box shares the arrow's border. Typing a line updates the page and the meter to the same value (0.106). With the setting off, the computed value is 0. Default ambience still shows the meter. `npx tsc --noEmit` clean. `node scripts/pagination.check.ts` exit 0.
- Not checked: preview pages. The scroll box keeps the caret progress while you preview another page, but the percent is hidden.
