# 2026-12-28 Review app: pipeline steps, live tasks, redesign

## Done
- `python/review_app.py`
	- State flags in `editor.json`: `split_checked`, `polished`, `previewed`. A re-split sets `split_checked` (the reviewer picked the split). Publish resets `previewed`.
	- `/agent` is rejected while the book is approved. It is also rejected before the chapter check, unless accepted proposals already exist (books reviewed before the check existed).
	- `/structure` is rejected while the book is approved.
	- A new agent review resets `polished`, because it rewrites `accepted/*.json`, which holds the polish fixes.
	- A successful polish sets `polished`.
	- New endpoints: `GET /api/tasks`, `GET /api/books/<id>/cover`, `POST /api/build` (`npm run build`), `POST .../split-checked`, `POST .../previewed`.
	- Static routes `/presentation/styles.css`, `/presentation/assets/*.svg` and `/src/fonts/*` replace `/fonts/*`. The paths match the repository, so the `@import` in styles.css resolves.
	- `/api/books` returns `appUrl`. The new `--app-url` flag sets it (default `http://localhost:5173/app/`).
	- Token use: `codex_usage` reads `~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl`. It sums the last `token_count.info.total_token_usage` of each session whose `session_meta.cwd` is the book folder and which started while the task ran.
		- Subagents have their own rollout files with the same cwd, so they are included.
		- The files are read incrementally, by byte offset per file.
		- tok/s is the output-token delta over the last 15 s of polls.
	- `last_log_line` reads only the last 4 KB of `agent.log`, replacing two full reads.
- `python/review_app.html`: full redesign on `presentation/styles.css`, the same Ink & Proofmark tokens and widgets as the app.
	- Auto/light/dark theme (`theme-dark` class, localStorage `review-theme`). The logo is inlined like in App.svelte.
	- 7 steps: Chapters, Agent review, Polish, Review, Approve, Publish (metadata check: cover, title, author, EPUB language, chapters), Check in app (Open in app link, Looks right, Build).
	- Tasks panel: elapsed time ticking every second, tok/s, output and total tokens, session count, chapter progress meter, last log line. It polls every 2 s while a task runs. A finished task reloads its book and shows the result.
	- Codex confirms are removed (run agent, polish, ask agent). Kept confirms: bulk decide, approve, withdraw, re-split, and re-running the agent after polish (that one loses polish fixes, not a cost question).
- Tests: 2 new in `review_app_test.py` (agent gate and flags; codex usage summing and incremental read). 16 pass with `polish_test`.

## Checked
- Browser on port 8799 (since stopped): light and dark themes, publish drawer with cover, tasks panel with injected sample data. No console errors, all assets 200.

## Follow-up: comparison and checkboxes
- The comparison stays side by side down to a 560px window.
- Change cards span up to twice the book measure (`--measure-book` 44rem). Plain book text keeps the measure.
- Word diff in `markDifferences`, LCS over tokens: words, whitespace runs, punctuation, plus a separator per block.
	- Removed tokens use `del.diff--removed` (strike-through, vermilion fill). Added tokens use `ins.diff--added` (green fill).
	- The diff is skipped when one side is empty (pure addition or removal), or above 4M table cells after the common ends are trimmed.
	- Pitfall: `markUnmapped` leaves one text node per letter, so the sides are normalized first. Without it, Black Beauty had 17,869 one-letter marks.
- The iPhone-style switches are now native checkboxes (`.checkbox`, `accent-color`).
- Checked in the browser at 1900px on Nineteen Eighty-Four: `----` is marked removed and `—` added.

## Not checked
- A real codex run with live counters (no credits spent).
- The real `npm run build` task.
- The Open in app link against a running dev server. The route `#/book/<id>` comes from `src/ui/router.ts`.

## Later: closable notices, per-session task view, heading check

- Message notice and Tasks drawer got Close buttons; finished tasks get Hide (keys in localStorage `review-hidden-tasks`).
- `rollout()` now also records agent path, nickname, running state (task_started vs task_complete/turn_aborted), last agent message and chapters named in tool calls. `task_view` returns `agents` with `proposed` per session; the drawer lists them when a task has more than one session.
- Codex subagent task payloads are encrypted in rollouts, so the chapter assignment is guessed from `chapter-N` / `chapter-{a..b}` in commands. It is noisy: sessions that look up shared chapters show extra numbers.
- `validate_text` (Python and TS) allowed no text before an unchanged heading; fixed so restored front matter (Communist Manifesto chapter 1 preamble) validates. Tests: refine_test, review_app_test, scripts/refine.test.ts pass.
