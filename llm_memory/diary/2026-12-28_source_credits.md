# 2026-12-28 Source credits (B7.3)

## Done
- Shipped text check: `grep -ic gutenberg public/books/*.html` finds 0 mentions in every published book. `public/llms.txt` and `sitemap.xml` are clean too. Cleaner start/end markers plus lint `leftover boilerplate` already remove them; no code change needed.
- About page: new section `#sources` ("Where do the books come from?") in `presentation/landing/about.html.j2`. Credits Project Gutenberg, Project Gutenberg Australia and Wikisource (the three `source.site` values in `fixtures/staging/books.json`: 160 gutenberg, 1 gutenberg-au, 5 wikisource). Says the copies are cleaned and not official editions of these projects (PG trademark terms).
- Translations in all 5 landing catalogs (cs, de, es, fr, sk), formal register. French question uses U+202F before `?`, like the other entries; French colons use a plain space in this catalog.
- Rendered with `./venv/bin/python python/landing.py`; all 6 about pages contain the section.

## Remains
- Cover images (`public/books/*.jpg`) not checked for printed "Project Gutenberg" text.
- Add Standard Ebooks to the credit list once B7.1 uses it.
