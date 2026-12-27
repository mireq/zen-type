# U9 Test automation

## Done
- `src/reader/input-matrix.ts`: pure generator of DOM event sequences for a text. Layouts: qwerty, qwertz, azerty, dvorak (AltGr `@` on qwertz and azerty). Dead-key styles: `composition` (Chromium Linux, Firefox), `windows` (no composition, AltGr = Ctrl+Alt), `webkit` (deleteCompositionText + insertFromComposition before compositionend). Caps Lock flips Shift on letters. IME option composes a run of chars with `Process` keys.
- `src/reader/input-matrix.test.ts` (U9.1, U9.3): replays every layout x dead-key style through `InputAdapter`; checks chars, physical codes and composed flags. 5 tests pass.
- `scripts/input.check.ts` (U9.2, U9.3, U9.4): Babička chapter 1 with `accents: require`, 24 chars per scenario. Playwright keyboard, wrong key + Backspace, every layout via dispatched DOM events, Caps Lock, IME events, Caps Lock note. Chromium also: trusted CDP `Input.dispatchKeyEvent` with qwertz codes, and CDP `Input.imeSetComposition` + `Input.insertText`. Args pick browsers; default runs all three.
- `scripts/visual.check.ts` (U9.5): Chrome, demo book, scripted keys give correct, error, skipped and pending text plus caret. 20 color schemes x light/dark = 40 PNGs in `scripts/visual-baselines/` (956K). Pixel diff with sharp: channel tolerance 24, fail above 0.1% changed pixels. `WRITE_VISUAL_BASELINE=1` writes baselines. Failed shots go to `*.actual.png` (gitignored).
- Firefox installed with `npx playwright-core install firefox` into `~/.cache/ms-playwright`.
- WebKit dropped from the check: Playwright's build needs exact ICU 74 libraries; the host has ICU 78. Its download removed.

## State
- `node scripts/input.check.ts chromium firefox`: passes (Chrome 159, Firefox 159).
- `node scripts/visual.check.ts`: passes on second run against fresh baselines.
- `npx tsc --noEmit`: clean.

## Findings
- Highlights cover only the current page, so the input check compares the typed-text suffix, plus the cursor from `#chapter-meter`.
- A wrong key moves the cursor but stays out of the `errors` highlight until later keys align it.
- Saved settings in localStorage skip the setup dialog.
- Skipped text uses the typed color in the default themes, so it is not visible in screenshots; the check still asserts the `skipped` highlight exists.

## Remaining
- Event sequences are written from documented browser order, not recorded on real keyboards. Replace one when a real recording disagrees.
- Firefox run logs a `[vite] (client) [console.error] {}` line; source not found, check still passes.
