# 2026-12-28 README, screenshots, landing hero and FAQ

## Done
- `README.md` (new): features with screenshots, data and privacy, development commands, layout, screenshot regeneration, license. Images point to `screenshots/*.png`, which is gitignored (`.gitignore` gained `/screenshots/`).
- `scripts/screenshots.ts` + `npm run screenshots`: details in [[screenshots]]. Shots: landing, home, library, book, stats (full page), typing, session, chapter-stats, settings, typing-dark, stats-dark, at 1440x900 and 2x scale, framed with a gradient backdrop and shadow via sharp.
- Settings panel wider: `--settings-width: clamp(20rem, 42vw, 36rem)` (was `clamp(20rem, 37vw, 28rem)`), select cap 15rem (was 12rem). Checked de and sk at 1440 px.
- Landing: new hero (h1, lead, "Start typing for free", "Try a short demo" pointing to the demo book, note), title "Free Typing Practice with Books | Zen-type", new meta and og description, FAQ section `#faq` (§ 6, six questions, note-list grid). Translated de, fr, es, cs, sk, formal address; French `?` takes U+202F like the rest of the catalog. Rendered with `python/landing.py`.

## Findings
- Typing the seed through the browser cost 13–17 ms per key under CPU contention, about 1.5 h for 65 days. The user stopped it. The Node replay plus `importBackup` takes seconds plus the restore.
- `importBackup` of a 3-month backup (108,904 dayUnits) took 162 s, and 620 s under load. A real user restoring such a backup waits minutes with no progress shown. This may be worth a roadmap item.
- A session flush cut off by navigation makes the next session start from a stale offset, which shows up as garbled text.

## Hero preview discoverability
- Tag "Demonstration" became "Try typing". `.book-page` lifts 3px and takes `--color-rule-strong` border on hover (`hover: hover` only). The new `.hero__demo-foot` row puts "Click to start typing" left of the "Pause animation" button. Translated in 5 catalogs and rendered. Checked desktop, hover, 390 px phone and Slovak.

## Remaining
- The hint says "Click" on touch devices too.
- The Slovak "Pochvala za rýchlosť slova" label wraps to 4 lines next to its 3-option segment, even in the wider panel.
- FAQ has no FAQPage JSON-LD.
