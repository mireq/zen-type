# 2026-12-29 Mobile charts

## Done
- `src/ui/Chart.svelte`: below 480 px chart width (`COMPACT_WIDTH`), axis titles are dropped and a legend from the series labels and strokes shows above the plot. The chart rebuilds only when the width crosses the threshold.
- New `legend` prop forces the legend; `SessionChart` popup uses it instead of its own legend markup (strings "Speed (WPM)" and "Slip" left the catalogs).
- `SessionChart` axis numbers take their series colors, like the progress chart.
- Touch tooltips: uPlot listens only to mouse events, and `pointerleave` fires after every touch lift. Touch pointerdown/move now call `chart.setCursor`; the tip hides on mouse leave or on a pointerdown outside the chart. `.chart` has `touch-action: pan-y` so a sideways drag scrubs.

## State
- svelte-check and tsc clean. Playwright probe at 390 px with touch emulation: tip stays after tap, hides after outside tap. Plot width at 390 px grew from ~140 to ~200 css px.
- Probe script: `~/temp/-home-mirec-Documents-Praca-python-marathype-web/chart-mobile/probe.ts` (uses `screenshots/.profile`).

## Warnings
- Not checked on a real phone. Legend swatch shape guesses: a series with `width` is a line, otherwise dots.
- Session dialog legend lost its old top margin (`--space-4`); only the chart was shot, not the whole dialog.

## Book page on narrow screens (`src/style.css`)
- User screenshot at ~604 css px: hero title ran under the actions, progress meter had zero width, fact dividers broke on wrap, chapter rows overflowed the card.
- New 800 px step: hero actions wrap into a row under the title, facts stack, chapter list drops accuracy and play columns. At 600 px actions stack full width, progress column hides.
- Speed column 4.5rem to 6.5rem at every width: "slov/min" and "mots/min" overflowed. Hero title min font 2.25rem to 1.875rem. Hero meter min width 4rem.
- Checked by screenshots at 400, 604, 760, 900 and 1200 px (Slovak, dark): `chart-mobile/book.ts`.
- Not done: the header nav still wraps the login button onto its own row at 400 px.

## Stats tables on narrow screens
- At 400 px the combination and session tables were 110–140 px wider than their cards.
- Below 36rem: combinations hide Presses and In words, sessions hide Consistency. Cell padding is smaller, number cells do not wrap, and only the sorted column keeps its sort mark. Below 25rem the tables use `--text-xs`.
- Session date and time are two spans (`date` plus a new `time` formatter) that each stay on one line.
- Pitfall: these narrow rules must come after the base `.stats__table` rules in `style.css`. Placed earlier, the same specificity loses.
- At 360 px the page was 394 px wide. Cause: `.visually-hidden` on a `<table>` does not clip it, because overflow does not apply to table boxes. The hidden key table is now wrapped in a `div.visually-hidden`.
- Checked with `chart-mobile/tables.ts` at 360, 400 and 604 px: every table fits its card, and the page width equals the viewport.
