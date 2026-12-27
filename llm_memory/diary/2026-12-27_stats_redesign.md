# 2026-12-27 Statistics page redesign

Reference: `Zen-Type_ Štatistiky písania.png` (untracked, repo root).

## Done
- `src/ui/StatsPage.svelte`: header uses `page-head--dunes` plus a `.stats__sun` disc; four summary tiles (average speed from `speed(sessions)`, time typed, sessions, characters typed) above § 1; § 1 Progress and § 3 Keyboard are `.wave-band` sections (`.stats__band`, moss variant `.stats__band--moss`); keyboard section is a two-column grid with an aside "Your keys at a glance".
- `src/style.css`: tokens `--band-moss`, `--band-cta`, `--sun-core`, `--sun-rim` (light-dark) in the `.app-page` palette; stats rules after `.stats__section`. Charts and tables inside a band get token overrides (`--color-ink`, `--color-rule`, `--color-primary`, `--rule`…), since `Chart.svelte` resolves colors on its host.
- Translations for 7 new strings in cs/de/es/fr/sk.

## State
- Checked in browser: light and dark at 1035/1280 px, light at 390 px. `svelte-check` 0 errors.

## Not done / notes
- Skipped from the mockup: change percentages, accuracy tile (no range-wide accuracy available without attempts), bamboo art, "Focus next" card in § 4, mountain silhouette.
- Sun is hidden below 1100 px, it would collide with title or date inputs.
- Chapter-scope view (`#/book/.../stats`) not checked visually; it uses the § 1 band and tiles too.

## Cream cards (second design, replaces bands)
User disliked the dark wave bands. New reference: `Zen-type štatistiky v krémových tónoch.png`.
- Removed: dunes header, sun, `.stats__band*`, tokens `--band-moss`, `--band-cta`, `--sun-*`.
- `.stats__card` (surface, rule border, radius, `--card-padding`) wraps the activity bar, progress chart, session chart and keyboard. "Show as a table" sits inside each card as a footer above a rule.
- Activity card has a legend: upper bound per level (`busiest * level / ACTIVITY_LEVELS`, now exported from `store/views.ts`); hidden below 36rem.
- Tiles moved into § 1: speed (bolt), accuracy (target), active days (calendar), characters (keyboard). Label in uppercase above the value; icons alternate rust and moss. Accuracy = matched / (matched + series errors) over the range, the same formula as one session in `progressPoints`.
- Checked light and dark at 1280 px and light at 390 px; svelte-check 0 errors.
- Activity bar: fixed 16 px day columns with `justify-content: safe end`; a ResizeObserver in the attach keeps it scrolled to the latest week after load and every resize (checked 390, 800, 1280 px). Tiles: min 15rem, so 800 px gives 2 × 2, not 3 + 1.
- Section alternation: § 1 and § 3 are `.wave-band.stats__wash` (band = `--color-wash`, ink and leaf kept), so paper and wash alternate like the landing "Your data" section; footer wash follows § 4 paper. Checked light and dark at 1280 px.
- Pre-existing: `Chart.svelte` resolves colors once, so a live system theme switch leaves charts in old colors until reload.
- Not done: chart legend from the reference (Chart has `legend: { show: false }`).

## Tile icons (follow-up, before the cream redesign)
- Tiles got stroke icons like the chapter-end dialog (`SessionDialog.svelte` stat snippet): gauge and clock paths copied, calendar copied from the dialog metadata, keyboard new. Icon spans two rows beside the value; below 36rem it sits above the value, content aligned to top. Checked light desktop and dark mobile.
