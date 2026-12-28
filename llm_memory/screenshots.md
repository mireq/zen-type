---
name: screenshots
description: "How README screenshots are regenerated (npm run screenshots), where the seeded profile lives, and its pitfalls"
metadata:
  node_type: memory
  type: project
  originSessionId: 45c6ca8b-4ee2-4991-8a73-fca346a4b415
  modified: 2026-12-28T11:47:45.016Z
---

README screenshots come from `npm run screenshots` (`scripts/screenshots.ts`). Framed images go to `wiki/screenshots/`. `wiki/` is a clone of the GitHub wiki repo `mireq/zen-type.wiki.git`, excluded from the main repo via `.git/info/exclude`. The README links them as `https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/<name>.png`. Plain shots, the profile and the seed backup stay in `screenshots/` (gitignored).

- Seed: replays ~3 months (65 practice days) of `typist.ts` sessions in Node through Engine, SessionClock, Recorder, recordFlush and saveFlush on fake-indexeddb. It exports a backup (`screenshots/seed-backup.zip`) and restores it with `importBackup` in `app/` of the browser profile `screenshots/.profile/`. The restore stages ~100k dayUnits and takes ~3 minutes. `.profile/.seeded` marks it done.
- Later runs skip the seed. The shoot copies the profile to `.shoot-profile/` each run, so the live typing session never accumulates in the seed. `RESEED=1` rebuilds from scratch.
- Needs Chrome and a free port 5199: IndexedDB is per origin, so the port is fixed.
- Seed flushes must pass the progress position (`offset`, `context`, `updatedAt`, `sessionId`) to `toRecord`, like `typing.ts`. Without it the book page shows every chapter as not started.
- The book shot uses Alice in Wonderland: 3 chapters done, 1 current, 8 untouched, and an illustrated cover. The user rejected The Book of Tea for its plain Gutenberg cover. The main book has too many done chapters above the fold.
- Landing shot uses `/?home`; without it the landing redirects a returning typist to the app.

**Why:** typing through the real browser UI took ~1 min per session (~1.5 h total), which the user rejected as too slow. The Node replay keeps stats consistent with real code and takes seconds.

**How to apply:** after UI changes, rerun `npm run screenshots`. After store schema or stats format changes, use `RESEED=1`. If a shot shows garbled typed text, a session flush was cut off by navigation; check that the shoot still uses the fresh profile copy.
