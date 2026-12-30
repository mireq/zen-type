# 2026-12-30 Visibility: SEO check, share tags

## Done
- Access log `/pl` request: no link or redirect to `/pl` in the site; likely an OVH bot probing locales.
- Live SEO check: sitemap.xml (26 URLs), robots.txt, canonical, hreflang, og:image `share.png` (1200x630) all return 200 and are correct. Landing pages have JSON-LD.
- New `presentation/landing/_social.html.j2`: Open Graph and Twitter tags shared by index, about, privacy and terms (`{% with og_title, og_description %}`). About, privacy and terms had no OG tags before.
- `og:title` of the landing pages is now the page title "Free Typing Practice with Books | Zen-type", translated in all locales; the image already carries the slogan. `app/index.html` got the same og:title plus `og:locale en_GB`.
- `python/landing.py --update` dropped the unused msgid "Zen-type: type your way through a good book" from the 5 catalogs; no new strings.
- `public/share.png` optimized with the user's PNG pipeline: 26373 to 19489 bytes, no visible change. Original in `~/temp/-home-mirec-Documents-Praca-python-marathype-web/share/share.orig.png`.
- Roadmap visibility.md: A4 book pages, A5 long-tail search text, A6 TypeLit comparison, B1 shareable result image, C1 more locales.

- Share image subline "Free typing practice with classic books" (Inter 500 31px, ink-muted) under the slogan; text block moved up from top 110px to 52px. Layout in `~/temp/-home-mirec-Documents-Praca-python-marathype-web/share/share-subline.html`, rendered with headless Chrome, optimized to 21007 bytes. Alt text updated in the template, `app/index.html` and 5 catalogs.
- Translated share images `public/share-<locale>.png` (de, fr, es, cs, sk; 19.7 to 20.7 kB), English stays `share.png`. Slogans come from the removed og:title translations; sublines are short new translations. Rendered by `~/temp/-home-mirec-Documents-Praca-python-marathype-web/share/render-locales.sh` from `share-subline.html`. `_social.html.j2` picks the image by locale; alt text in each catalog quotes the localized words. `/app/` keeps the English image.

## Warnings
- Image texts (subline translations, cs and sk slogan) were not reviewed by a native speaker.
- The generator lives outside the repo; regenerate with the script above after slogan changes.
- Previews not checked in Facebook Sharing Debugger or LinkedIn Post Inspector; needs deploy.
- Share image text is English in every locale; no generator source exists in the repo.
