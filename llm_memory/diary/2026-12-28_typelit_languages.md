# 2026-12-28 typelit.io non-English books into staging

## Check
- typelit.io language pages (/de /es /fi /fr /it /nl /pt /ru) on 2026-12-28: 43 books, same list as `BOOK_CANDIDATES.md` (collected 2026-12-23). None of them was in staging or published; only Czech books were non-English.

## Done
- `fixtures/staging/wanted.tsv`: new trailing column `language` (empty = en). Appended 42 rows: de 11 (Anna Karenina is two Gutenberg volumes: `anna-karenina-de-1`, `-2`), es 9, fi 3, fr 8, it 3, nl 5, pt 3. Ids: English id plus `-<lang>`, or own id for originals without an English row (`schimmelreiter`, `arsene-lupin-fr`, `lusiadas`, `os-maias`, `bras-cubas`).
- `build.py`: catalog match uses the row language; pins `twenty-thousand-leagues-fr` 54873 (illustrated Hetzel), `divine-comedy-it` 1000 (complete), `candide-fr` 4650.
- Rebuilt `books.json`: 208 books; no old entry changed. Backup: `~/temp/-home-mirec-Documents-Praca-python-marathype-web/typelit-langs/books.before.json`.
- `fetch.sh` downloaded the 42 EPUBs; `fetched.tsv` has their sha256.
- Skipped: Russian (Анна Каренина, Преступление и наказание): Cyrillic, and not on Gutenberg.

## Editions that differ from typelit
- `study-in-scarlet-fi` is Gutenberg 52253 "Vainottu" (Timo Tuura); typelit title "Tutkimus tulipunassa" is not on Gutenberg.
- `oliver-twist-es` is 62201 "Los Ladrones de Londres", translated from the French adaptation; no plain Spanish Oliver Twist on Gutenberg.
- `schimmelreiter` is 74008, a 1908 Boston Ginn school edition: may carry English notes or vocabulary.

## Warnings
- `published` for new rows is the original work's year, not the translation's year (Gutenberg pages lack it). Only the US `freeFrom` uses it; all are US public domain via Gutenberg anyway.
- EU `freeFrom` is wrong-ish where the catalog omits the translator: de Anna Karenina, de Oliver Twist, de Schatzinsel, nl Anna Karenina show the author's date only. Null where translator death year is unknown (de Alice, es Dickens/Dostoyevsky/Jekyll/Oliver, fr Jane Eyre, it Alice, nl Kerstlied).
- Not EU free yet: `alice-in-wonderland-fi` 2029, `little-women-fi` 2062, `study-in-scarlet-fi` 2034, `oliver-twist-nl` 2031, `picture-of-dorian-gray-nl` 2031.
- No keyboard for it, nl, pt, fi (`keyboard-letters.json` has en cs sk de fr es only).
- `fetch.sh` refetches every book whose EPUB is absent, including the 25 already published ones whose EPUBs were cleared from `epub/`. It did so here; I deleted those 25 EPUBs and their duplicate `fetched.tsv` rows again.
