# Error text contrast (U7.11)

The U7.9 audit found 18 scheme variants with error text below 4.5:1 on the error background. The worst were turbo-vision at 2.47, solarized dark at 2.93 and solarized light at 3.36.

Options measured with `~/temp/-home-mirec-Documents-Praca-python-marathype-web/contrast/error-contrast.ts`. It runs in Chrome over every scheme and variant:
- Change the background: the error background drops to 1.03 to 1.17:1 against the paper, so the highlight almost disappears. Solarized dark has no solution this way.
- Change the error text color: a 4 to 14% shift for most schemes (53% white for turbo-vision). The underline against the paper rises to 5.1 to 7.9:1. This option was chosen.

Changes in `src/style.css`:
- In `:root`, `--theme-error-color` is the accent mixed with 10% black in light themes and plain accent in dark themes. Dark-only schemes set `color-scheme: dark`, so they keep the plain accent.
- Turbo-vision: accent mixed with 55% white.
- Dracula: accent mixed with 18% white.
- Solarized: 16% black in light, 30% white in dark.
- `scripts/a11y.check.ts`: low error text contrast is now a failure, not a warning. The shortcut comment was removed.

Checks:
- The scratch script reports no variant below 4.5:1.
- `node scripts/a11y.check.ts` passed.
- `node --test src/settings/settings.test.ts` passed 17 of 17.

Not checked: the look by eye. Custom error colors chosen by the user are not checked against contrast.

The F2 read-aloud screen reader check (U7.10) was done by a blind tester and passed (user, 2026-12-29).
