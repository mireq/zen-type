# Staging batch 2 (2026-12-30)

Same workflow as [batch 1](2026-12-29_staging_batch1.md). Scratch dir `S=~/temp/-home-mirec-Documents-Praca-python-marathype-web/batch2` (copies of `lanes.sh`, `api.py`, `advised.py`, `apply_advice.sh`, plus new `structure.sh`); `$S/batch.txt` holds the 20 ids.

- `mv_to_finished.sh`, `fetch.sh` and CLEANING.md now use `fixtures/staging/epub/finished/` (the user's folder; they had moved 48 published EPUBs there by hand).
- Loaded the next 20 staging EPUBs (`don-quixote-es` .. `hamlet`), ids from the app's suggestion. No overrides existed.
- Structure agent: about 30 s per book. `review_client.py wait` returns at once for structure runs; `structure.sh` logs the agent status after it.
- Splits: advice applied by `apply_advice.sh`, all 20 split-ok. Exceptions:
  - Resplit fails with "Invalid title in chapter N" when a chapter start holds `<br>` lines (multi-line title).
  - Gatsby: dedication dropped from the selector (`div[id^="chapter-"] > h2`, 9 chapters).
  - Hamlet: selector without the two scanner notes and the two multi-line entrance directions (`#id00410`, `#id00575`); 18 chapters, titles are Folio scene headings or entrances.
  - Franklin: the title page `div.start-of-book` is multi-line, so Part I runs on under "INTRODUCTORY NOTE (1/3..3/3)" and Parts III-IV under "Continuation ... (1/4..4/4)". 11 chapters. The user may retitle.
- Review and polish: `lanes.sh batch.txt` started 07:5x, log `$S/lanes.log`.

## Token optimization (user asked, after credits ran out at 07:52)

- Measured from `~/.codex/sessions` (script `~/temp/-home-mirec-Documents-Praca-python-marathype-web/optimize/usage.py`): every task ran on `gpt-6.3-astra` medium (config default). Batch 1 review subagents: 300 sessions, 9.9M uncached + 79M cached input; main review agents 37 sessions, 1.4M uncached + 44M cached; structure 50 sessions, 1.2M uncached + 12M cached. Subagents inherited the parent model and full history (`spawn_agent` `fork_turns` default `all`).
- Change: `add_book.py` `CHEAP_MODEL = 'gpt-6.2-sol'`; structure agent runs `-m gpt-6.2-sol -c model_reasoning_effort="low"`; `review-prompt.md` step 1 tells the main agent to spawn subagents with that model, `reasoning_effort` `low`, `fork_turns` `none`, and a self-contained message. Main review agent keeps astra medium (it judges every edit). `PROMPT.md` is written only at load, so the 20 batch 2 prompts were patched in place.
- Test, Gatsby (9 chapters, 4 subagents): 89k uncached (64k on sol) vs 178k Demian and 197k Lupin of similar size in batch 1; cached about the same. Quality good: restored dedication/epigraph, lyrics as verse, and the schedule the cleaner had dropped.
- Found U+2060 (word joiner) in Gatsby's schedule, an unmapped symbol: `cleaner.py` now strips it with the other invisible characters. Gatsby hunk `8:111:112` revised without it. Tests 41 OK, golden 34/34.
- `review_client.py changes ID --summary` groups changes by first note with ids, replacing my ad-hoc awk triage.
- Gatsby decided (0 undecided). Lanes restarted for the other 19 (`$S/rest.txt`).
- 12:07 codex out of credits again. Decided before that (all sure changes accepted): Gatsby, Dracula (138), Don Quijote (75), Dubliners (9), Elements of Style (65, restored comparison tables the cleaner dropped), Enchiridion (11). The 6 reviews used the cheap subagents and looked as good as batch 1.
- Left for the user: Don Quijote `47:0:21` drops a stray `]` from the chapter XLIII heading; the app rejects it ("Heading and title differ in chapter 48") until the title changes too.
- Resume: start the app, then `setsid nohup sh $S/lanes.sh $S/remaining.txt` (14 ids). App, lanes and codex are stopped.
- 17:4x resumed. Decided: Emma (review found 0 edits in 55 chapters; source clean, cleaner already marks the charade verse), Erewhon (9), Everlasting Man (4), Farewell to Arms (89), Faust (993: verse marking; fixes "’It" to "’lt", "tune" to "tunc"). 11 of 20 done.
- 18:11 out of credits again. `remaining.txt` now holds the 9 unreviewed ids. App, lanes and codex stopped.
- User asked to lower the models further. `add_book.py` now has `AGENT_MODEL = 'gpt-6.2-sol'` (main review agent through the `run_agent` default options, structure agent, and polish through `polish.py`) and `SUBAGENT_MODEL = 'gpt-6-luna'` (review subagents via the prompt). The 9 remaining batch 2 `PROMPT.md` files were switched from sol to luna. Tests 27 OK. Not yet tested on a real book: credits are out. On resume, check the first book's review quality (verse, italics, scene breaks, restored dropped text) before trusting the rest.
- Flatland test with the sol main agent and luna subagents: 72k uncached tokens in total (Gatsby with an astra main agent and sol subagents used 89k), and no astra usage at all. Quality was acceptable: verse epigraphs, footnote removal and the typo fixes `disadvantagous` and `weights` were right, and the agent kept a repeated "our". One weakness: the main agent let a subagent merge the 19-line dedication into one paragraph; hunk `0:0:26` was revised to keep the lines.
- Flatland writes powers as `3<sup>2</sup>`, which the cleaner flattens to `32`. The agent restored them as `3²` and `3³`. `²` was missing from `src/engine/typing-map.json` (`¹` and `³` were present), so it was added as `"²": ["2"]`. Engine and lint tests pass (46). The cleaner's flattening of `<sup>` digits is still open as a possible shared fix.
- 21:4x started the last 8 books with lanes.
- 21:44 to 22:00, the last 8 books on the sol and luna setup, all decided: Federalist (88; fixes "To Set" to "To Sit" and "Usays hee," to "(says he)"), Frankenstein (4), Franklin (30; footnotes, italics, schedule rows; the temperance dot grid stays dropped), Germinal (50), Great Expectations (4), Grimm (95; verse, one added closing quote), Gulliver (7), Hamlet (27; songs as verse, split run-together speeches).
- Gatsby's revised hunk `8:111:112` showed up as undecided again at the end, so the revision was redone. The cause is unknown; the revised hunks in Flatland and the two Alice books kept their decisions.
- Batch 2 is complete: all 20 books are reviewed and polished. Only Don Quijote `47:0:21` (the stray `]` in the chapter XLIII heading, which needs the title changed too) is left for the user. Next, the user publishes the books and runs `sh fixtures/staging/mv_to_finished.sh`. The app, lanes and codex are stopped.
