# 2026-12-27 Resync guard on repeated phrases (E3.5)

## Problem
- `resync` took the nearest exact match of the last 12 typed keys within 512 ahead.
- Probe: user skips from a prefix straight to the second copy of a 46-char refrain. The first copy is more than F=32 ahead, so the DP cannot reach it.
- Old engine: jumped to the first copy (cursor 70 to 143), then a second resync skipped the real copy (190 to 393). Second refrain shown as SKIP.
- When the first copy is within F=32, the DP aligns to it itself. Resync is not involved; both alignments cost the same. Not changed.

## Change (`src/engine/engine.ts`)
- `resync` scans all matches in reach. Each gets `backwardAgreement`: count of open typed keys before the row that match the text before the candidate, back to the chapter start.
- Longest agreement wins. A tie returns false; the next keys retry, and the tie breaks once the tail reaches text that differs between copies.
- The commit goes to the path point at row `row - agreement`, anchor `position - agreement`, so keys typed while the tie lasted land on the chosen copy. Without this, those keys committed as substitutions at the first copy. Fallback to the old 12-key commit when that point is not ahead of the path.
- The nearest-match "not ahead of the aligned path" early return is kept.

## State
- New test in `src/engine/engine.test.ts`: 38/38 pass. Fuzz test passes. `npx tsc --noEmit` clean.
- `npm run bench`: all ok; 3% errors key p99 8.9 us, p99.9 17.6 us.
- Probe scripts: `~/temp/-home-mirec-Documents-Praca-python-marathype-web/resync-repeat/` (`probe.ts` new engine, `probe-old.ts` + `engine-old.ts` = HEAD before change).

## Warnings
- A repeat longer than about 256 keys (forced commit) can still commit nonsense while waiting on a tie.
- Not tested on a real book with refrains (songs, liturgy).
- Bench baseline before the change was not re-run on this machine; only thresholds checked.
- Incident: an accidental `git stash -q` reverted the two edited files mid-session. Restored with `git stash pop` right away; stash list back to its earlier state. Rule updated in `~/.claude/MISTAKES.md`.
