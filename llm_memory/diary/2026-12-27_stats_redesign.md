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
- Activity levels: log scale. `activityCuts` (views.ts) gives 3 cut points log-spaced between the quietest and busiest typed day, floored by `niceFloor` to 10^n × [1, 1.1 … 1.9, 2, 2.5 … 4.5, 5, 6, 7, 8, 9]. Flooring keeps the busiest day on level 4. Legend shows `< c1`, `c1 – c2`, `c2 – c3`, `≥ c3`, `0`; rows with equal bounds are hidden. Test added in views.test.ts (16/16 pass). In browser with one day: legend `≥ 350`, `< 350`, `0`.
- Activity tooltip: one shared `popover="manual"` (`.activity__tip`, role tooltip) shown on pointerenter/focus, hidden on pointerleave/blur; the hovered day gets `anchor-name: --activity-tip`. `ActivityDay` gained `total: DayTotal | undefined`. Shows full date, characters, minutes (ceil), wpm, accuracy, or "No typing". Native `title` removed.
  - Gotchas: `tipDay` must be `$state.raw` (deep `$state` proxies the object, identity check fails). `position-area: top` clamps inside its area and never flips; explicit `bottom: anchor(top)` + `justify-self: anchor-center` + `position-try-fallbacks: flip-block` flips at the viewport top. Measured: 8 px gap above, flips below near top, centered, 8 px from the right edge on 390 px.
- Chart tooltips (`Chart.svelte`, generic for every uPlot chart): a `setCursor` hook (merged with caller hooks) moves a zero-size `.chart__anchor` to the highest point at the hovered index; a per-chart anchor name from `$props.id()`. The popover lists each shown series with a non-null value: color swatch (`series.stroke`), label, `series.value` formatter; title from series 0 `value`. Progress x series got a `dateTime` formatter; speed formatters now add `wpm` ("{0} wpm" already translated). Tooltip CSS generalized to `.tip` / `.tip__title` / `.tip__swatch`, shared with the activity bar. Popover is `aria-hidden`; tables stay the text alternative. Checked progress and session charts and the activity tip at 1280 px.
- Sessions table (§ 1): sortable headers (`sortHeader` snippet, `aria-sort`, ↓ ↑ ↕ marks) via pure `sortProgress` in views.ts (missing values last; test added, 17/17 pass); 20 rows per page with First / Previous / "Page X of Y" / Next / Last; re-sorting returns to page 1; page clamps when the range shrinks. Checked with 45 temporary sessions in the devtools profile (removed after).
  - Gotcha: `/* @wc-include */` on a string argument in a markup expression is not extracted; one-word labels went through a `$derived` array with `label` properties instead.
- Sessions table as a user list, not chart data: trend columns removed; Duration column (`activeMs` as m:ss, sortable); summary "Show all sessions"; the date cell is a button stretched over the row (`::after`, tr `position: relative`) that dispatches `SESSION_STATS_EVENT`, so a click anywhere in the row opens the session dialog. `ProgressColumn` now `startedAt | activeMs | wpm | accuracy | consistency`. Checked: click on the accuracy cell opens "Štatistiky sedenia".
- Activity note simplified: "Darker days mean more typing. Click a day to see only that day." User asked: no tykanie in translations. Fixed my entries to neutral wording (sk/cs reflexive "sa/se zobrazí", de "Ein Klick … zeigt", es "Al hacer clic … se muestra"; "Your keys at a glance" without "your"). Older app strings still use informal forms (e.g. "Vyber deň"), not changed.
- Pre-existing: daily record chars (378, attempts) differ from tile characters (377, matched).
- Pre-existing: `Chart.svelte` resolves colors once, so a live system theme switch leaves charts in old colors until reload.
- Not done: chart legend from the reference (Chart has `legend: { show: false }`).

## Tile icons (follow-up, before the cream redesign)
- Tiles got stroke icons like the chapter-end dialog (`SessionDialog.svelte` stat snippet): gauge and clock paths copied, calendar copied from the dialog metadata, keyboard new. Icon spans two rows beside the value; below 36rem it sits above the value, content aligned to top. Checked light desktop and dark mobile.

## Formal address in all app translations
- User asked to drop informal address ("tykanie") in the whole app. Decision: buttons and labels use the infinitive ("Vybrať knihu", "Buch wählen", "Elegir un libro"); sentences use the formal form (Vy / Sie / usted) or neutral wording. French already used "vous".
- sk.po and cs.po rewritten by hand. de.po (48 entries) and es.po (56 entries) changed by exact-match scripts in `~/temp/-home-mirec-Documents-Praca-python-marathype-web/tykanie/` (`fix_de.py`, `fix_es.py`, scanner `find_informal.py`). "Go to" became "Springen zu" in German.
- Checks: rescan finds no du/dein/tu/tus/tú; `msgfmt -c` reports only the existing missing `plural=` header; `npx wuchale` extraction finished.
- Landing page catalogs (`presentation/landing/locales/*.po`) changed too, at the user's request: sk 90, cs 90, de 79, es 89 entries, using the same rule. CTA buttons and feature titles use the infinitive ("Začať písať, je to zadarmo", "Buch wählen", "Ver cómo funciona"); the stats example "You typed 3 pages" became impersonal ("Napísané 3 strany kapitoly 4."). Applied with `apply_lines.py` plus `landing_<lang>.tsv` in the scratch dir, which checks each old msgstr start. Pages regenerated with `python3 python/landing.py`. A scan of the generated sk, cs, de and es pages finds no informal words. `msgfmt -c` fails on every landing catalog, French too, because they have no PO header.
- Risk: the scan is regex-based, so informal forms mid-sentence without a pronoun can remain.
- Follow-up: the user still saw "Vitaj späť". The earlier regex scans missed greetings and imperatives. Fixed in the app catalogs:
  - sk and cs: Vitaj/Vítej, Zlúč/Slouč, "Znova načítaj … použi", "exportuj", "vyber deň", "pozri", "odhlás", and cs "Přepiš".
  - es: Recarga, consulta, Retoma, escribe, Libera, Llevas, Puedes.
  - de: "Öffne oder importiere".
- New check: list every word that opens a sentence, a clause or a markup tag (Unicode-aware Python), then read the list by eye. The final scan of sk and cs for words ending in -š finds only "príliš". `npx wuchale` extraction finished.

## Section cleanup (later the same day)
- Removed "One session" section: the session dialog opens from the sessions table. Sections renumbered §1 Progress (band), §2 Keyboard (plain), §3 Tricky combinations (band). Removed unused `.stats__session` CSS.
- Keyboard: "Show as a table" removed. Keys show a shared popover tooltip on hover (`.tip`, anchor `--key-tip`): key label, presses, median time, slips, or "Not typed yet". The table stays as `visually-hidden` for screen readers, because the keymap is `aria-hidden`.
- Combinations: two cards, "Three letters" and "Two letters", each a table (Keys as `.kbd` caps, Presses, Slips, Median time, In words). Replaced `.combo-list` CSS with `.stats__combos`.
- Translations: 5 new strings in 5 locales. svelte-check 0 errors, 0 warnings.
- Browser check (dev server, Chromium): stripes alternate correctly; key tooltip shows above the key with the right numbers.
- Unchecked: combinations tables in the browser. The test profile had too little typing (needs 20 attempts per pair).
- Limit: key tooltips are pointer only; keyboard users get no tooltip, screen readers use the hidden table.

## Keys with few presses
- User's takeout (Drive sync files only, not restorable as a backup) has 13,398 raw keystrokes: Q 5, J 37, Enter 39 raw presses. The key map counts only committed presses, so J and Enter can fall under `MIN_KEY_SAMPLES` (20). Counting script: `~/temp/<project>/takeout/count_keys.ts`.
- Decision (user): keys with 1–19 presses show as the lightest heat level ("ideal"), in `StatsPage.svelte` only; `keyboardMap` still returns undefined shades for them. Untyped keys stay plain. The tooltip adds "Too few presses to rate. Shown as ideal until 20 presses."; the aside note says so too. Translated in 5 locales.
- Checked in Chromium: J (1 press) gets heat 1 and the tooltip note; Q (no record) stays plain. svelte-check clean.

## Sessions table section
- A speed histogram section was built, then dropped by the user before review; its code and catalog entries are removed (files restored to the commit, obsolete empty entries cleaned).
- "Show all sessions" accordion removed. The sorted, paged sessions table is now its own last section: §4 Sessions (§2 in the chapter view), always expanded. "Sessions" reused its old translations from the obsolete catalog entries.
- Stripes: §1 band, §2 plain, §3 band, §4 plain. Checked in Chromium; svelte-check clean.
