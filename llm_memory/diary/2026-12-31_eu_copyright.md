# 2026-12-31 EU copyright years, about page, roadmap cleanup

## EU copyright (B7.5)
An external review pointed out that three newly added books are still protected in the EU under life plus 70 years. Only 1984 had a `freeFrom` entry, so nginx withheld nothing in the EU.

`src/book/catalog.json` now carries `freeFrom.EU`, the first public domain year (death year + 71):
- Bertrand Russell, The Conquest of Happiness: died 1970, `EU: 2041`.
- Ernest Hemingway, A Farewell to Arms: died 1961, `EU: 2032`.
- Hermann Hesse, Demian (English translation): died 1962, `EU: 2033`. The translator is not named in the shipped text.
- Sunzi, The Art of War: found while checking translators. The text is Lionel Giles's translation, and Giles died in 1958, so `EU: 2029`.

The review app keeps hand-edited catalog fields such as `freeFrom` on republish (`python/review_app.py`).

Checks: `node scripts/restricted-books.ts` writes 115 map lines, including `~^SK:` lines for all four books. `node --test src/book/books.test.ts`: 7 pass. `Intl.DisplayNames` names the `EU` region "European Union", so the book page notice reads correctly.

Not checked:
- Production: the build must be uploaded and nginx reloaded. A 451 from Slovakia has not been seen yet.
- Translators of the other translated books were not audited. Examples whose translator death year is unknown or not in the text: the Finnish Alice (Anni Swan, if hers, died 1958), Dead Souls, Botchan, the Spanish Crime and Punishment, the German and Dutch Anna Karenina.
- Authors were checked by death year only for the EU and US regions; other countries (UK, Switzerland, countries with life plus 80 or 100) have no rules.

## About page
The about text said every library book is in the public domain. It now says the books are in the public domain in the United States, the European Union or both, and that a book still under copyright in one of them is not offered there and shows a notice. Translated in cs, sk, de, es, fr and pl (formal or neutral wording), pages rendered with `python/landing.py`.

## Roadmap
- B7.6: the user said that the added books are reviewed, so the "only the demo stays published" part of the decision is replaced by that statement.
- U21 Levels removed from `roadmap/reader-ui.md` (epic, suggested order entry and open question) and from the `ROADMAP.md` description, as out of scope.
