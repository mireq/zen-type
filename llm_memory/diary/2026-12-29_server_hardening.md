# Server hardening: CSP, cache, rate limit, 404, health

All five were launch gaps found by a review, not roadmap items.

## Changes
- `INSTALL.md` nginx section, `/etc/nginx/conf.d/zen-type.conf` in http context:
  - The `zen_type_api` limit is 60 requests per minute with a burst of 60, so a school class behind one NAT can sign in together. Over the limit, nginx returns 429.
  - `$zen_type_cache_control`: `/assets/` gets one year and `immutable`. `/api/` gets none, because Flask sends `no-store`. Everything else gets `no-cache`: HTML, `app/sw.js`, books and covers.
  - `$zen_type_script_src`: `/app/` allows `'self'` only. The site pages also allow `'unsafe-inline'`, because their inline scripts differ per page (Jinja values) and take no user input. This is marked as a shortcut.
  - `$zen_type_not_found` picks the 404 page by locale prefix.
- In the server block: CSP, `X-Content-Type-Options`, `Cache-Control` and `error_page 404`. A comment warns that `add_header` in a location drops all server-level headers.
- CSP: `default-src 'self'`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob:`, `font-src 'self' data:`, `connect-src 'self' https://www.googleapis.com`, `worker-src 'self' blob:`. Also `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` and `frame-ancestors 'none'`.
  - `font-src data:` is needed because Vite inlines small woff2 files. The first browser run caught 4 blocked fonts.
  - Referrer-Policy was left out: Flask already sets `no-referrer` on `/api/`, and a second header would conflict.
- 404 page:
  - New template `presentation/landing/404.html.j2`. `python/landing.py` renders it as `NOT_FOUND_PAGE` to `404.html` and `<locale>/404.html`, outside the sitemap.
  - `<base href>` keeps Vite's relative asset links working at any depth. The page has `noindex` and no skip link, because `#top` would resolve against the base.
  - Two new strings were translated in 5 catalogs, in neutral wording.
  - The 6 pages were added to the `vite.config.ts` inputs, and `AGENTS.md` mentions `404.html`.
- `backend/wsgi.py`: `GET /api/health` returns 200 `ok` after `SELECT 1`, or 503 on `psycopg.Error`. `INSTALL.md` has a new Monitoring section: monitor `/api/health` and `/`.

## Checks
- `backend/test_wsgi.py` passed, run against a temporary PostgreSQL 18 (initdb `--locale=C`). It covers health 200 and a 503 with a patched pool. Backend requirements went into a scratch venv at `~/temp/<project>/backend-venv`, because the repo venv lacks them.
- `npm run build` succeeded.
- A local nginx at `~/temp/<project>/nginx/nginx.conf` used the same config without TLS.
  - curl: `/app/` and `/app/sw.js` are `no-cache`, assets are `immutable`. `/de/missing/deep` returns 404 with the German title. `/api/health` returns 502 with no Flask running, as expected.
- `~/temp/<project>/nginx/csp-check.ts` (Chrome) visited landing (EN, DE, with demo typing), about, the deep 404, app home, library, book, typing, stats and a PDF upload. It found no CSP violations after the `font-src` fix. The PDF.js worker loaded, and the upload reached review. The 404 page links resolve to `/de/?home` and `/app/`.

## Remaining
- Deploy: copy the config to the server, reload nginx, and run the curl checks in `INSTALL.md`.
- Set up an uptime monitor. This needs the user's account.
- Not checked in the browser: Drive sync (`www.googleapis.com`) and the sign-in redirect under the CSP. Ambience shaders were not opened under the CSP either.
- Cover `.jpg` 404s in the local build are missing local covers, not a CSP problem. They are the same as the "3 unrelated 404s" in the ambience diary.

## 2026-12-30: Production check
- The user confirmed that Google Drive sync works on production under the CSP, and that Search Console is set up (Visibility A3 closed).
- curl against zen-type.com: `/app/` sends the full CSP, `X-Content-Type-Options: nosniff` and `Cache-Control: no-cache`, so the nginx config is deployed. `/api/health` returns 200.
- `/de/missing` returns the German 404 page, but `/pl/missing` returns the English one, although `/pl/404.html` exists with the Polish title. The server's nginx 404 locale map still lacks `pl` (Visibility C1 deploy step).
- Remaining: uptime monitor; `pl` in the 404 map. Ambience shaders under the CSP were not opened.
- Later the same day: after the user's server change, `/pl/missing` and `/pl/missing/deep` return 404 with the Polish title. The user set up the uptime monitor in GlitchTip. Server hardening is done, except that the ambience shaders were not opened under the CSP.
- Correction: Bing Webmaster Tools is not set up yet, so A3 was reopened with Bing as the remaining subtask.
- The user opened the ambience shaders on production: they work, with no errors in the console. Server hardening is fully done.
