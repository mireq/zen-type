# 2026-12-28 Source credits (B7.3)

## Done
- Shipped text check: `grep -ic gutenberg public/books/*.html` finds 0 mentions in every published book. `public/llms.txt` and `sitemap.xml` are clean too. Cleaner start/end markers plus lint `leftover boilerplate` already remove them; no code change needed.
- About page: new section `#sources` ("Where do the books come from?") in `presentation/landing/about.html.j2`. Credits Project Gutenberg, Project Gutenberg Australia and Wikisource (the three `source.site` values in `fixtures/staging/books.json`: 160 gutenberg, 1 gutenberg-au, 5 wikisource). Says the copies are cleaned and not official editions of these projects (PG trademark terms).
- Translations in all 5 landing catalogs (cs, de, es, fr, sk), formal register. French question uses U+202F before `?`, like the other entries; French colons use a plain space in this catalog.
- Rendered with `./venv/bin/python python/landing.py`; all 6 about pages contain the section.

## Remains
- Cover images (`public/books/*.jpg`) not checked for printed "Project Gutenberg" text.
- Add Standard Ebooks to the credit list once B7.1 uses it.

# Country restrictions (B7.5) and book counts (B7.8)

## Decisions
- User picked nginx GeoIP (server blocks the file) and a hand-edited `freeFrom` in `src/book/catalog.json`. Rejected: browser time zone check alone, because the file would stay downloadable.
- `null` year means unknown, so the region is restricted (same meaning as staging `build.py`).
- shortcut: countries outside the US and EU regions get no restriction.
- Unknown reader country (dev server, offline, failed lookup) shows every book; nginx still blocks the file.

## Done
- `src/book/regions.ts`: `restrictedCountries(freeFrom, year)`. US covers PR, GU, VI, AS, MP, UM. EU covers the 27 member states. An unknown region key throws, so a bad catalog fails `npm run build`.
- `books.ts`: catalog type gains `words`, `characters`, `freeFrom?`; `readerCountry()` fetches `/api/country` once (5 s timeout).
- `library.ts`: hides built-in books restricted in the reader's country.
- `scripts/restricted-books.ts` (in `prebuild`) writes `public/books/restricted.map`, lines like `"US:/books/<id>.html" 1;`. Today 7 lines (1984 in US plus territories).
- `INSTALL.md`: GeoIP2 module, GeoLite2 with `geoipupdate`, `map` with `include` of the generated file, `location /books/` returns 451, `location = /api/country` returns JSON from nginx with no backend code.
- Privacy policy: new sentence on the country lookup, translated in 5 catalogs (formal register).
- `review_app.publish()`: adds `words` (whitespace split) and `characters` (UTF-16 units, like app offsets); a republish merges into the old entry, so `freeFrom` survives. Test updated.
- Backfilled counts for all 21 catalog books; 1984 has `freeFrom: {US: 2045}`.
- Checks: `regions.test.ts` and `books.test.ts` 7 pass; `review_app_test` 9 pass; `tsc --noEmit` clean.

## Not checked
- nginx config never ran; the server needs the module, database and reload.
- The library filter has no test and was not run in a browser with a US country.
- A direct link to a hidden book loads it, gets 451, and shows the generic load error.

## Replaced the same day: notice only
- User: if a notice is enough for Project Gutenberg (Australia), drop the backend complexity and show the same notice. Explained first: the browser cannot stop the download; time zone is the only private client-side hint.
- Removed (own uncommitted work, restored with `git checkout` after checking the diff held only this session's lines): nginx GeoIP docs in `INSTALL.md`, `/api/country`, `readerCountry()`, library filter, `scripts/restricted-books.ts` and its `prebuild` entry, `src/book/regions.ts` and test, privacy policy sentence and its translations.
- Added `copyrightRegions(freeFrom, year)` in `books.ts` (test in `books.test.ts`): regions whose year is still ahead, or `null`.
- `BookPage.svelte`: one muted line under the progress bar per region: "This book may still be under copyright until 2045 in some countries (United States). Check the copyright law where you live before you read or type it." Region names come from `Intl.DisplayNames`, so they need no translation. Translated in 5 app catalogs, formal register.
- First try was a `.notice` box in the dark wave band: its title took the band's light text colour and was unreadable. Moved into the hero.
- Character count changed to the sum of chapter lengths, matching the book page (1984: 584424, before 584447 with 23 chapter newlines). Catalog recomputed.
- Checks: `books.test.ts` 6 pass, `review_app_test` 9 pass, `tsc` clean, screenshot of the 1984 page in Slovak looks right.

## Cover check (later the same day)
- Checked all 23 covers in `public/books/*.jpg` two ways: OCR (`tesseract`) and a contact sheet (`montage`) read by eye. OCR found the text on only 1 of the 7 covers, so the visual check is required.
- 7 covers show the generated "Project Gutenberg" pattern cover with the name printed: Canterbury Tales, Civil Disobedience, As a Man Thinketh, Book of Tea, Communist Manifesto, Botchan, Candide.
- Fallback: when `<id>.jpg` is missing, `BookCard.svelte` hides the broken `img` and the generated cover shows (`builtInCoverUrl` in `src/ui/library.ts`). Deleting the 7 files is therefore enough. Waiting for the user's approval.
- The pipeline (`write_cover` in `python/add_book.py`) would copy such covers again for new books. Following the project rule, there is no publisher-specific filter: the cover is part of the manual review.
- Unverified: cover art rights can differ from the text. 1984 uses the 1949 first-edition jacket. The Call of Cthulhu uses the 1928 Weird Tales magazine cover, whose artist is not identified.

## Cover replacement (user asked: public domain, good looking, verified)
- Replaced 6 covers in both `public/books/<id>.jpg` and `fixtures/books/<id>/<id>.jpg`. The review app publishes the fixture copy, and both folders are gitignored. Originals backed up in `~/temp/-home-mirec-Documents-Praca-python-marathype-web/covers/original/`. Build script: `~/temp/.../covers/build.py` (sources in `covers/candidates/`). Sizes and JPEG settings match `write_cover`.
  - Candide: 1759 title page, Commons `File:Candide1759.jpg` (Gallica, PD).
  - Communist Manifesto: 1848 first-edition cover, Commons `File:Communist-manifesto.png` (PD).
  - Book of Tea: 1906 Duffield first-edition cloth cover, Internet Archive `b28106362` (Wellcome). Typographic only. Library sticker and shelf tab covered with a mirrored cloth patch from the right side.
  - As a Man Thinketh: 1913 Crowell cover, Internet Archive `cu31924029124308` (Cornell: "no known copyright restrictions in the United States"). Handwritten call number painted over with the paper colour.
  - Civil Disobedience: 1856 Maxham daguerreotype, Commons `File:Benjamin_D._Maxham_-_Henry_David_Thoreau_-_Restored.jpg` (PD-Art, PD-old-70), cropped to 2:3.
  - Canterbury Tales: Kelmscott Chaucer title page (Morris, 1896), Commons Google Art Project scan (PD-old-100), left page of the spread.
- Botchan: no good public-domain cover found. The 1918 Tokyo cover is muddy red cloth, even with a contrast boost. The 1918 title page is plain. The 1907 Uzurakago (Hashiguchi Goyō) cover is blind-embossed black. Deleted both copies, so the app's generated cover shows.
- Kept:
  - The Call of Cthulhu: the Weird Tales cover is by Hugh Doak Rankin (died 1956-01-03). US PD (published 1928); life+70 PD from 2027-01-01.
  - 1984: Commons tags the jacket "PD textlogo", artist Michael Kennard.
  - Brothers Karamazov and Bartleby: the EPUBs say "New original cover art included with this eBook is granted to the public domain".
  - The other old covers are scans of pre-1929 printed covers.
- Unverified: the Count of Monte Cristo cover (new book, added by the user in parallel). It is a 19th-century engraving with plain title type, and the EPUB has no note about the cover.
- Checks: contact sheet of the new covers, and a library page screenshot with the seeded profile (all covers show, Botchan generated).
- Commons search API returned `cirrussearch-too-busy-error`. The pageimages API of the Wikipedia articles plus Commons `imageinfo` extmetadata (licence) worked instead.
