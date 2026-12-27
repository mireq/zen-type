# 2026-12-27 Structure agent test loop

## Finding
- `james-allen-as-a-man-thinketh`: auto split gave 1 chapter. Contents list nests all 7 chapters under one top-level entry; small front entries merge; 43k chars < MAX_CHAPTER, so nested pass never runs (`cleaner.py` auto branch). `nested` mode and selector `h3` split it right (h3 also yields a "BY" title-page chapter, 341 chars).

## Done
- Decisions (user): CSS selector, not XPath. LLM always judges the split, code checks only feed it. One codex session loops itself (option B), max 3 attempts, told when the last one comes. TypeScript cleaner gets no selector mode / LLM part.
- `python/cleaner.py`: override option `chapterSelector` (CSS). Forces mode `selector`; a match on a block or on a wrapper starts a chapter at its first text block; contents headings ignored; text before first match dropped; invalid CSS raises ValueError.
- `python/cleaner_cli.py`: override validation accepts `chapterSelector`.
- `python/add_book.py`: `split_options`, `outline`, `split_problems` (cleaner error, <2 chapters, size cuts, empty/repeated titles, <90% of widest mode's text), `try_split` (records `structure-attempts.json`, refuses after 3), `structure_advice` accepts selector and only a tested pick, `resplit`/`prepare` take a selector, outlines.json gets `selector`.
- `python/try_split.py`: agent CLI, `try_split.py <mode>` or `--selector CSS`, run from the work directory.
- `scripts/structure-prompt.md`: selector mode, test loop section, new output format.
- `python/review_app.py` + `.html`: resplit passes selector; split panel shows the agent selector option with its tested outline, and lists the attempts with failed checks.
- Tests: `cleaner_test` selector test, `review_app_test` resplit test extended. 31 tests pass, `npx tsc --noEmit` clean. CLI checked on a copy of the James Allen work dir.

## Remaining / warnings
- Real codex run of "Ask agent" not tried (uses codex account).
- Override with `chapterSelector` copied to `overrides/` is unknown to TS cleaner (`corpus-golden.ts`, `add-book.ts`).
- An invalid CSS selector uses up one of the 3 attempts.
