# 2026-12-28 Quality rounds (B9.6, B9.7)

Previous round: [round 1](2026-12-24_quality_rounds.md) (cleaner vs the 8 published books).

## Round 2: corpus lint
- Corpus: 33 books in `fixtures/corpus` (symlink to `epub-corpus/`), 17,815,949 chars. Golden check passed 34 of 34 before changes, so goldens matched the current cleaner.
- Lint errors: 2, both `leftover boilerplate`, both known since cleaner round 18 and single-book:
	- `moby-dick`: "Original Transcriber’s Notes" block (`div.mynote`) at book start, mentions "Project Gutenberg’s archives". Fixed: `overrides/moby-dick.json` skips `div.mynote` (one match in the EPUB). Chapter 0 lost 377 chars.
	- `1984-gutenberg-au`: "Project Gutenberg Australia" after `THE END`. `overrides/1984.json` existed but under the published book name, not the corpus name. Fixed: `overrides/1984-gutenberg-au.json` with the same selectors (`a[href='/']`, `hr[width='40%']`). Book now ends with `THE END`; splits 4 to 3, bold 1 to 0.
- Goldens updated for these 2 books only; recheck 34 of 34 pass. Lint errors now 0.
- Warnings (unmapped letters left out), totals across the corpus: markup-like character 2151, number-only paragraph 452, paragraph under 3 chars 358, all caps run of 4+ words 272, paragraph over 5000 chars 12, chapter under 500 chars 4, hyphen before space 3, straight double quote in curly book 3, straight single quote 1. Not reviewed this round.
- Scratch: `~/temp/-home-mirec-Documents-Praca-python-marathype-web/quality-rounds/lint-hits.ts <book>...` prints each lint error hit with context.

## Round 3: published books audit (no codex)
- Scope (user): the 21 books in `public/books/`, already published; polishing.
- Scratch `quality-rounds/published-audit.ts [--detail]`: lints each published HTML and counts `issues` left in `fixtures/books/finished/<id>/accepted/*.json` from the earlier agent review.
- Lint errors: 0 in all 21. Warnings (unmapped letters left out): straight double quote in a curly book 1234 (all Art of War), markup-like character 1019, all caps run 146, number-only paragraph 39, paragraph under 3 chars 35, paragraph over 5000 chars 27, hyphen before space 12, chapter under 500 chars 12 (8 are the demo).
- Open review issues in published books: Canterbury Tales 31, Art of War 20, Bleak House 16, Karamazov 16, 1984 11, Pride and Prejudice 5, Anna Karenina 3, Babička 1, Bartleby 1, James Allen 1, others 0; Alice and the demo have no work dir. Per 100K: Art of War 6.6, Canterbury 2.5, 1984 1.9, Bleak House 0.8, Karamazov 0.8, Pride 0.7.
- Issue kind seen in Art of War: the source has the same flaw (unmatched brackets, `Hsin- ch’eng`, verse printed inline), so the reviewer kept the source text. Fixing them is an editorial choice beyond the source.
- Hyphen before space: some are correct suspended hyphens (`hind- and fore-legs`, `tea- and flower-masters`); others look like line-break damage (`Fu- chaio`, `Mei Yao- Ch’en`, `vain- glory`, `pure- souled`).
- Not known: whether the user already looked at these issues in the review app (`editor.json` stores decisions by position, not per issue).

## Polish tool (user request: auto fixes, codex checks, decisions automatic, few tokens, review app)
- `python/polish.py <id or work dir> [--dry-run] [--model NAME]`. Finds fixes on lines no change hunk covers, plus one line around each (a diff merges neighbours into the change hunk and drops its decision):
	- straight `"` (also `&quot;`) to curly in a book that uses curly quotes; certain when the line's double quotes then alternate open/close;
	- straight `'`: after a letter or punctuation `’` (certain); at a word start uncertain (`’tis` vs `‘`);
	- `X- Y` hyphen before space: always uncertain (line-break damage vs suspended hyphen).
- Certain fixes apply by rule. Uncertain ones go to one `codex exec` with low reasoning effort, no subagents, ±60 chars of context per spot (`POLISH.md` → `polish-verdicts.json`). Verdicts approve / reject / modify (modify: at most 4 chars, no letters or markup; empty replacement counts as reject).
- Fixes become edits with `kind: polish` appended to `accepted/chapter-N.json`; the review app shows type `polish edit` (in `CHANGE_TYPES`). Hunks that hold only polish edits and flags get decision `accepted` with `by: polish`, after `validate_chapter`. Rejected spots are remembered in `polish.json` (id + line fingerprint) and not asked again; unanswered ones are asked on the next run. Refuses an approved book, like other edits.
- Review app: "Polish" button in step 2, runs in the agent thread (`start_agent(directory, 'polish')`), status "Polishing…", summary shown when done. `add_book.run_agent` got an `options` argument for codex flags.
- Tests: `python/polish_test.py` (4: spot rules, full flow with mocked codex, background run from the app, approved book refused). `review_app_test`, `cleaner_test`, `refine_test`, `remap_test` pass. Page script passes `node --check`. Not clicked in a browser.

### Run on The Art of War (work dir `fixtures/books/finished/active-6th-century-b-c-sunzi-the-art-of-war`)
- Backup before the run: `~/temp/-home-mirec-Documents-Praca-python-marathype-web/quality-rounds/backup-art-of-war`.
- First run found problems: codex answered 84 of 105 (prompt now states the count), polish fixes next to agent changes merged into their hunks (neighbour lines now excluded), codex "modify" with an empty replacement to delete unpaired quotes (prompt now says reject). Restored the backup and reran.
- Final run: 868 rule fixes, codex checked 98 (77 approved, 6 modified, 15 rejected, 0 unanswered), 262 hunks accepted, 2 lines skipped (not unique in the chapter). About 25K codex tokens, 27 s.
- Approved copy in `/tmp`: 273 of 1169 lines changed, `&quot;` 1234 → 289; validation passed. The 289 left sit in or next to change hunks, in rejected spots or in skipped lines.
- Earlier decisions: none of the change decisions dropped; 8 flag-only acknowledgements gone (flags never block).
- Already before polishing, 3 cleaner-change hunks in the work dir had lost their decisions (stale fingerprints), so the book needs those 3 decided before approval.
- Moved the polished work dir back to `fixtures/books/active-6th-century-b-c-sunzi-the-art-of-war` (user request), so the review app lists it.
- Moved, withdrew approval, polished and approved again (user request): Canterbury Tales, Anna Karenina, The Book of Tea. Backups `quality-rounds/backup-<id>`, script `quality-rounds/polish-approved.py`. Canterbury: 0 fixes (its spot sits next to a change since the neighbour rule). Anna Karenina `hind- and fore-legs` and Book of Tea `tea- and flower-masters`: codex rejected both as suspended hyphens, correctly. All three outputs are identical to the published files: no republish needed. Work dirs now in `fixtures/books/`.
- Moved the other 15 work dirs listed in `src/book/catalog.json` from `finished/` to `fixtures/books/` (user request). Left in `finished/`: `1984`, `dracula`, `pride-and-prejudice`: not in the catalog, no `editor.json`, no output; old work dirs superseded by the published ids. Catalog books without a work dir: Alice, the demo.
- State of the 19 work dirs: every saved output equals its published file. Approved under the current code: 16. Not approved because older decisions no longer match the model: Art of War (3 undecided), Babička (10), Karamazov (17). Their published files are unaffected; they need those decisions before a new approval.
- Review app book list (user request, replaces moving books to `finished/`): `/api/books` also returns `published`, from `published_books()`: work dirs whose saved `<id>.html` is byte-equal to `public/books/<published target>.html`. The page hides them unless "Show published" is checked; the open or requested (`?book=`) book stays listed. Test added to `test_publish_copies_book_cover_and_catalog_entry`. On the real tree: 19 work dirs, 18 hidden, Art of War shown (its saved output, approved by the user meanwhile, differs from the published copy).
- Other published books: only Canterbury, Anna Karenina and The Book of Tea have one uncertain spot each; they are approved, so polishing needs a withdrawn approval first.

## Warnings
- Overrides are gitignored: the two new override files exist only on this machine.

## Remaining
- Reviewer issues per 100K chars (B9.7 second gate) need codex source review over the corpus. Not started; waiting for the user's choice of scope (it uses the codex account).
