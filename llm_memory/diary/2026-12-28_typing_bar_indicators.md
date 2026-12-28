# 2026-12-28 Typing bar: account initials and typing/paused dot

## Done
- `GoogleSync` now mounts outside `.app-page` in `App.svelte`; the page is `hidden` on the typing screen, and a modal dialog under a `display: none` ancestor never renders. Account state (`account`, `displayName`, `failed`) is bindable; App renders the header "Log in" / name button.
- Both triggers dispatch `ACCOUNT_DIALOG_EVENT` (exported from `typing.ts`); GoogleSync listens and opens its dialog.
- Typing bar: `#account-toggle` (last in the menu). `showAccount(name, syncPaused)` in `typing.ts` shows initials (first and last word of the display name, one letter for an email) or a person icon; accent color when sync paused.
- Typing bar: `#typing-state` dot after the brand. Filled while typing, hollow when paused or after `sessions.idleThreshold` without input. Driven from `updateLiveAids`; hidden in reader mode and drills.
- Dialogs got class `sync-dialog`, added to the landing palette selector in `style.css`, so they keep the landing colors outside `.app-page`.
- Translations: "Sync paused", "Paused" in cs, de, es, fr, sk.
- `scripts/drive.check.ts`: after login, opens a typing route, clicks `#account-toggle` with "AM", checks the dialog opens. Whole check passes.

## Checks
- `npx tsc --noEmit`, `npx svelte-check`: 0 errors.
- Screenshots via `~/temp/-home-mirec-Documents-Praca-python-marathype-web/typing-bar/shot.ts` (wide 1280, narrow 375): dot, person icon, "AM" and dialog over the typing screen look fine.

## Revision (user: less distracting)
- Dot removed. Typing state now lives in `document.title`: "Paused · <book> · Zen-type" when paused or idle, "<book> · Zen-type" while typing; reader mode drops the prefix; drills and other screens keep the page's original title. `showPageTitle()` also runs after a book's title is set and in `showRoute`.
- Account toggle: plain muted initials, no circle; red only when sync paused.
- Checked by script: before typing, typing, idle 3 s, home titles as expected. `drive.check.ts` passes.

- Then (user): the title prefix is a symbol, not a word: "● " typing, "○ " paused or idle, none in reader mode. "Paused" msgid is now obsolete (`#~`) in the catalogs.

## Side effect
- OAuth return to a typing route now shows the sync dialog over the typing screen (before, it opened invisibly inside the hidden page).
