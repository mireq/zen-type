# 2026-12-28 Mobile headers

## Done
- Typing bar, container ≤ 47rem: Home, Books, Chapters icons hide; copies (`.more-menu__nav`) show at the top of the More popover. Bar went from 2 rows (100px) to 1 row (64px) at 375px.
- Container queries do apply inside the top-layer popover (checked in Chrome).
- Menu links call `hidePopover()` on click: a popover stays in the top layer when its page hides.
- `chaptersLink` became `chaptersLinks` (bar + menu copy), both hrefs set on book load.
- Reader option `menuEntry: HTMLElement` became `focusMenu: () => void`; typing.ts focuses the first item with `checkVisibility()`. Escape: desktop focuses Home, mobile focuses Session statistics.
- App header (`.site-header__inner`): `padding-block: var(--space-3)` at every width. Bug was 601–800px: nav wrapped, padding only existed ≤600px, so login button touched the rule. Now 13px gap. Brand name `nowrap`; nav row gap `--space-2`; nav right-aligned above 600px, left-aligned below.
- `npx wuchale`: no new strings, only reference lines in catalogs.

## Notes
- Dev env has no `VITE_GOOGLE_CLIENT_ID`; login button was faked via DOM injection for checks.
- Login button gets the global `button:not(.button)` bordered look: same specificity as `button.site-header__link`, later rule wins. Left as is.
- SetupDialog segmented controls overflow at 375px ("Skryť" clipped). Not fixed.
