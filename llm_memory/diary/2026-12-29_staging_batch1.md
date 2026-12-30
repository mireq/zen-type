# Staging batch 1 (20 books), 2026-12-29

## Goal

Load the first 20 staging EPUBs (alphabetical, `alice-in-wonderland-it` … `don-quixote`; `alice-in-wonderland-fr` was already loaded) into the review app. For each: structure agent, split, review, polish, then decide the changes I am sure about. The user approves the rest and publishes.

## Tools added

- `python/review_client.py`: CLI over the review app API (load, status, chapters, structure, review, polish, resplit, split-ok, wait, changes, decide, decide-type). Docs: CLEANING.md "Review app from the command line". `changes` shows word-level diffs for same-line-count hunks.
- `fixtures/staging/mv_to_finished.sh`: moves staging EPUBs byte-identical to a loaded `fixtures/books/*/book.epub` to `fixtures/staging/finished/`; `fetch.sh` skips those.
- Scratch: `~/temp/-home-mirec-Documents-Praca-python-marathype-web/batch20/` (`batch.txt` ids, `lanes.sh` 2-lane review+polish queue, `lanes.log`, `apply_advice.sh`, `advised.py`).

## Findings

- Machine has 3 GB RAM. 10 parallel codex reviews: 5 died with SIGKILL, and an earlier run rebooted the machine. Run at most 2 codex jobs.
- Overrides are keyed by book id: copied `anna-karenina-de-2.json` and `devils-dictionary.json` to the review app ids.
- New overrides: `lewis-carroll-le-avventure-dalice-nel-paese-delle-meraviglie.json` (skip transcriber note box), `nikolai-vasilevich-gogol-dead-souls.json` (skip title page/preparer's note and footnotes).
- Don Quixote: advised selector minus `h4#pgepubid00002`, so the editor's note before the first chapter drops.
- Alice IT advised selector failed ("Invalid title in chapter 1", poem title is multi-line); used auto plus the override.
- Dutch Anna Karenina id: `graf-leo-tolstoy-anna-karenina-nl` (suggested `-2` collided with the English book).
- Run the app detached (`setsid nohup`); a background run tied to the session died with it. Never `pkill -f` a pattern contained in the same command.
- For a cleaner-only hunk, "accepted" keeps the cleaner output, "rejected" restores the source.

## Progress

- All 20 loaded and split-checked.
- Reviewed and polished, all changes decided: Alice IT, Anna Karenina vol. 1, Crime and Punishment.
- Reviewed, polish failed: Braz Cubas, El crimen y el castigo. Not decided yet: polish changes accepted proposals and resets decisions on those hunks.
- Blocker: codex `ERROR: Your workspace is out of credits.` at 13:45. The 15 other reviews failed. Anna vol. 2 has 40 partial proposals.

## Resume (after codex credits return)

Scratch dir `S=~/temp/-home-mirec-Documents-Praca-python-marathype-web/batch20`; `$S/remaining.txt` holds the 17 unfinished ids.

1. From the repo root, start the app detached: `setsid nohup venv/bin/python python/review_app.py --port 8765 > $S/app.log 2>&1 < /dev/null &`
2. Start the queue: `setsid nohup sh $S/lanes.sh $S/remaining.txt > /dev/null 2>&1 < /dev/null &`. Each lane reviews a book (skipped when the review is done), then polishes it. Progress goes to `$S/lanes.log`.
3. Wait for new lines in `lanes.log` with a background until-loop, not by polling.
4. Per polished book: `c() { venv/bin/python python/review_client.py "$@"; }`, then `c changes ID | cut -c1-240`, then `c decide-type ID "agent edit" accepted`, `c decide-type ID "agent title" accepted`, or `c decide ID CHANGE --as ...`. Leave unsure changes to the user.
5. At the end, stop the app and the lanes with bracketed patterns (`pkill -f "[r]eview_app.py --port 8765"`).
6. The user approves, publishes, then runs `sh fixtures/staging/mv_to_finished.sh`.

Notes for the rest of the batch:
- zsh does not word-split `$C`; use the `c` function.
- Structure advice had loose ends. David Copperfield: about 40 "back" links at the end of chapter 64; the review agent should drop them. La divina comedia (es): the last canto holds back matter, and the part headings trail the previous canto.
- Earlier review changes were mostly title-page, contents and imprint removals, footnote-marker removals and source-faithful hyphens (`Hin- und`). These were safe to accept.

## Session 2 (credits back, then out again at 19:55)

- Lanes ran 13:47 to 19:55. Anna NL review took about 5.5 h; most other reviews then finished within minutes (per-chapter results were already saved by the first session).
- Reviewed, polished and decided: Anna vol. 2, Anna NL, Lupin, Braz Cubas, Cándido, Candide, El crimen, Copperfield, Dead Souls, Gibbon, Demian, The Possessed, Devil's Dictionary. With session 1, 16 of 20 books are done.
- Left for the user (undecided):
  - Braz Cubas, 14: cleaner turns Machado's dot-only dialogue (chapters 55 "O velho dialogo de Adão e Eva" and 139) into `<hr>`. Rejecting restores the dots.
  - Gibbon, 1: `47:12:46` removes editor commentary at a boundary the agent marked unverified.
  - Devil's Dictionary, 6: issue fixes that change Bierce's wording (`rights` to `rites` may be a pun; `turn` to `turned`, `reknown` to `renown`), and `4:162:164` with `∺` (U+223A, unmapped symbol; a lint error if accepted; an override `replace` to ` — ` would fix it).
- Accepted on sight: footnote markers and bodies, title pages and contents, Gutenberg licence, verse classes, line-break joins, `<hr>` for 5em/5% gap paragraphs, moved part headings, OCR typo fixes the source index or grammar confirms (`homen`, `ida`, `deeia`, Heine `Eu` to `Du`, `Barbari Ans`, `Maxen Tius`).
- Codex out of credits again at 19:55: the reviews of the 3 Dante editions and Don Quixote failed. `remaining.txt` now holds those 4 ids. La divina comedia already has 136 undecided partial proposals.
- Resume as above (start app, `lanes.sh remaining.txt`). The app, lanes and codex are stopped.

## Session 3 (2026-12-30)

- Credits back. The last 4 books ran 06:15 to 06:28 (per-chapter results were saved, so the runs only finished). All accepted: Spanish Dante 314 (initial joins, chapter-end rules, footnote markers), Longfellow 110 and Italian Commedia 102 (verse classes, canticle headings), Don Quixote 19 (poem labels, scene break, 261 "back" links).
- Batch 1 done: all 20 reviewed and polished. Only the 21 changes listed in session 2 stay undecided (Braz Cubas 14, Gibbon 1, Devil's Dictionary 6). The app, lanes and codex are stopped.
- Next: the user decides those, publishes, then runs `sh fixtures/staging/mv_to_finished.sh`.
- French Alice (`lewis-carroll-aventures-dalice-au-pays-des-merveilles`, staging `alice-in-wonderland-fr.epub`, loaded before batch 1) had no review. Reviewed and polished; 21 changes decided. Title-page hunk `0:0:12` revised to keep only the `<h1>`: accepting the full removal fails with "Heading and title differ in chapter 1". `mv_to_finished.sh --dry-run` already lists its EPUB (same bytes).
