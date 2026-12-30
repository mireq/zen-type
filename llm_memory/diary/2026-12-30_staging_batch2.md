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
