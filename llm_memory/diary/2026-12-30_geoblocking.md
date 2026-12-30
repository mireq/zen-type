# 2026-12-30 Geoblocking of catalog books (B7.5)

The user asked to implement geoblocking of books, update the install instructions and prepare what is needed. This reverses the 2026-12-28 decision "no country detection and no blocking". The design follows the version that was built and removed on 2026-12-28 (see [source credits diary](2026-12-28_source_credits.md)); the copyright notice on the book page stays.

## Done
- `src/book/books.ts`: `restrictedCountries(freeFrom, year)` expands the regions from `copyrightRegions` into ISO country codes. `US` covers US, PR, GU, VI, AS, MP, UM; `EU` covers the 27 member states. An unknown region key throws, so a catalog typo fails the build. Shortcut comment: countries outside these regions get no restriction (EEA, UK and Switzerland are not covered).
- `books.ts`: `readerCountry()` fetches `/api/country` once (5 s timeout); an empty country, an error or a non-OK response gives `undefined`.
- `src/ui/library.ts`: `loadLibrary` hides built-in books restricted in the reader's country. Unknown country shows every book.
- `scripts/restricted-books.ts`, added to `prebuild`: writes `public/books/restricted.map` with regex lines such as `~^US:/books/<id>\. 1;`, which match every file of the book (HTML, cover, remaps, legacy JSON). Today it holds 7 lines: 1984 in the US and its territories.
- `INSTALL.md`: new "Country restrictions" section (module and `geoipupdate` install with Debian/Ubuntu package names, MaxMind account and `/etc/GeoIP.conf`, cron), `geoip2` block and `map "$zen_type_country:$uri"` with `include` of the generated file in the http context, a server-level `if ($zen_type_withheld) { return 451; }`, `location = /api/country` answered by nginx, a reload step after every upload, and live checks.
- Privacy policy: one new paragraph about the country lookup, translated in de, fr, es, cs, sk and pl with formal or neutral wording; the `updated` date is now 2026-12-30; pages rendered.

## Checks
- `node --test src/book/books.test.ts`: 7 pass (new test for `restrictedCountries`). `npx tsc --noEmit` clean.
- Local nginx 1.x with `ngx_http_geoip2_module` and `/usr/share/GeoIP/GeoLite2-Country.mmdb`, test config in `~/temp/-home-mirec-Documents-Praca-python-marathype-web/geoblock/nginx.conf` (uses `source=$http_x_test_ip` to fake the client address): 8.8.8.8 gets `{"country":"US"}` and 451 for the 1984 HTML and cover; GB and BR addresses get 200; other books 200; no address gives `{"country":""}` and 200; other `/api/` paths still reach the proxy location. An empty map file passes `nginx -t`.
- Browser (Vite dev server with a stub on port 8000 answering `/api/country`): with `US` the library has no 1984 and still has Anna Karenina; with `GB` 1984 is shown.

## Debian 13 (user: the server runs Debian GNU/Linux 13)
- I checked the trixie package pages and the package sources (packages.debian.org, sources.debian.org): `libnginx-mod-http-geoip2` 1:3.4-6 is in main. `geoipupdate` 7.1.0-1 is in contrib and uses `/etc/GeoIP.conf` and `/var/lib/GeoIP`. It ships `geoipupdate.timer` (Wed and Sat, New York time zone) and an `/etc/cron.d/geoipupdate` that runs only without systemd. Its default `EditionIDs` are Country and City.
- `INSTALL.md` now says to enable `contrib`, install `mmdb-bin` for `mmdblookup`, edit the package's `/etc/GeoIP.conf`, and enable the timer. I removed my own cron block, which would have overwritten the package's cron file.

- The server's Debian repositories are not in `debian.sources`: `/etc/apt/sources.list.d/` holds only `pgdg.sources`, so they are probably in `/etc/apt/sources.list`. `INSTALL.md` still names only `debian.sources`.
- The user administers the server as root and asked to remove `sudo` from `INSTALL.md`. Plain `sudo` prefixes are gone, `sudo -u zentype psql` became `runuser -u zentype -- psql`, and the reload after upload became `ssh root@zen-type.com 'nginx -t && systemctl reload nginx'`.
- Server setup: `nginx -t` failed with `unknown directive "geoip2"`. `50-mod-http-geoip2.conf` exists in `modules-enabled/`, but the server's `nginx.conf` has no `include /etc/nginx/modules-enabled/*.conf;` and no `load_module`. `INSTALL.md` now covers both `sources.list` formats and says to check for that include line.
- After the module load fix, the user confirmed the setup works. Live check from Slovakia: `/api/country` returns `{"country":"SK"}`, and the 1984 book returns 200. I did not see a 451 from a US address on production; the local nginx test showed it.

## Not checked or limited
- The server setup never ran. The module's file in `/etc/nginx/modules-enabled/` was not confirmed from the package file list.
- A direct link to a hidden book (book page, shared result, typing route) loads it, gets 451 and shows the generic load error.
- A book downloaded to the Cache API before the block keeps working offline.
- VPNs and wrong GeoIP data bypass or misapply the block; unknown country gets every book.
- The Polish privacy catalog already used informal "twój"/"prosisz" in older entries; the new entry is neutral, the old ones were not changed.
- The map is computed for the build year; a rebuild and nginx reload are needed when a book enters the public domain.
