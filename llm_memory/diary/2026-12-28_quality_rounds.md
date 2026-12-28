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

## Warnings
- Overrides are gitignored: the two new override files exist only on this machine.

## Remaining
- Reviewer issues per 100K chars (B9.7 second gate) need codex source review over the corpus. Not started; waiting for the user's choice of scope (it uses the codex account).
