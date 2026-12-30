# Deploy Zen Type

## Build and upload

Restore `public/books/` before building. Set `VITE_GOOGLE_CLIENT_ID` to Flask’s `GOOGLE_CLIENT_ID` for Drive sync.
Deploy Flask before publishing the frontend. Sessions expire six months after sign-in or the last successful token renewal.

```sh
set -e
npm ci
npm run build
rsync -az dist/ deploy@zen-type.com:/var/www/zen-type.com/web/static_assets/
```

The build writes `books/restricted.map`, the list of books that nginx withholds per country (see [Country restrictions](#country-restrictions)). Nginx reads that file only on start and reload, so reload nginx after every upload. Rebuild at least once a year as well: the map is computed for the build year, and a book becomes available in a country only after the build for the year in which it enters the public domain there.

```sh
ssh root@zen-type.com 'nginx -t && systemctl reload nginx'
```

## Flask

```sh
rsync -az backend/{wsgi.py,requirements.txt,schema.sql} deploy@zen-type.com:/var/www/zen-type.com/web/app/
```

On the server:

```sh
cd /var/www/zen-type.com/web/app
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
runuser -u zentype -- psql -d zentype -v ON_ERROR_STOP=1 -f schema.sql
.venv/bin/python -c 'from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())'
touch settings.env
chmod 600 settings.env
vi settings.env
```

Use the generated `SECRET_KEY` once. Keep it across deploys. Register the redirect URI in Google Cloud.

```ini
DATABASE_URL=postgresql:///zentype
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=https://zen-type.com/api/oauth/callback
SECRET_KEY=...
```

## Local development

`npm run dev:drive` starts Flask on port 8000 and Vite on port 5173. Vite forwards `/api` to Flask. The script applies `schema.sql` on every start.

```sh
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
createdb zentype
```

Add `http://localhost:5173/api/oauth/callback` as a redirect URI in Google Cloud. Export the same keys as on the server, for example in `.envrc`:

```sh
export DATABASE_URL=postgresql:///zentype
export GOOGLE_CLIENT_ID=...
export GOOGLE_CLIENT_SECRET=...
export GOOGLE_REDIRECT_URI=http://localhost:5173/api/oauth/callback
export SECRET_KEY=...
```

Open `http://localhost:5173/app/`, not `127.0.0.1`: the session cookie needs the same host as the redirect URI.

## systemd

`/etc/systemd/system/zen-type.service`

```ini
[Unit]
Description=Zen Type Flask API
After=network.target postgresql.service

[Service]
User=zentype
WorkingDirectory=/var/www/zen-type.com/web/app
EnvironmentFile=/var/www/zen-type.com/web/app/settings.env
ExecStart=/var/www/zen-type.com/web/app/.venv/bin/gunicorn --workers 1 --worker-class gthread --threads 8 --bind 127.0.0.1:8000 wsgi:app
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```sh
systemctl daemon-reload
systemctl enable --now zen-type.service
```

On upgrade, install requirements and rerun `schema.sql` before restarting. Run `systemctl daemon-reload` after unit changes.

```sh
systemctl restart zen-type.service
```

`/etc/cron.d/zen-type` (local PostgreSQL)

```cron
15 3 * * * zentype /usr/bin/psql -d zentype -v ON_ERROR_STOP=1 -qc 'DELETE FROM drive_sessions WHERE expires_at <= now()'
```

## Country restrictions

Some catalog books are in the public domain only in some countries. Their entries in `src/book/catalog.json` carry `freeFrom`, the first public domain year per region (`US`, `EU`); `null` means the year is unknown, so the book is withheld in that region. `restrictedCountries` in `src/book/books.ts` lists the countries of each region.

Nginx looks up the reader's country from the client IP address in a local GeoLite2 database. It answers `451 Unavailable For Legal Reasons` for every file of a withheld book under `/books/`, and it serves the country at `/api/country`, so the app hides those books from the library. Readers whose country is unknown (lookup failed, private address) get every book.

The server runs Debian 13 (trixie). `geoipupdate` is in the `contrib` area, so add `contrib` after `main` before installing: on the `trixie` and `trixie-updates` lines of `/etc/apt/sources.list`, or on the `Components:` line of `/etc/apt/sources.list.d/debian.sources`, whichever file lists the Debian repositories. The module package adds `/etc/nginx/modules-enabled/50-mod-http-geoip2.conf`, but nginx reads it only if `nginx.conf` has `include /etc/nginx/modules-enabled/*.conf;` at the top, in the main context. If `grep -n modules-enabled /etc/nginx/nginx.conf` prints nothing, add that line, or only `load_module modules/ngx_http_geoip2_module.so;`; otherwise `nginx -t` fails with `unknown directive "geoip2"`. `mmdb-bin` provides `mmdblookup` for the checks below.

```sh
apt update
apt install libnginx-mod-http-geoip2 geoipupdate mmdb-bin
```

Create a free MaxMind account and generate a licence key. The package installs `/etc/GeoIP.conf`; fill in the account ID and key, and keep only the Country database:

```ini
AccountID ...
LicenseKey ...
EditionIDs GeoLite2-Country
```

```sh
chmod 600 /etc/GeoIP.conf
geoipupdate
ls -l /var/lib/GeoIP/GeoLite2-Country.mmdb
```

The package's `geoipupdate.timer` fetches updates on Wednesdays and Saturdays. Its `/etc/cron.d/geoipupdate` runs only on systems without systemd, so leave it as it is. Nginx reloads the database by itself (`auto_reload` below).

```sh
systemctl enable --now geoipupdate.timer
systemctl list-timers geoipupdate.timer
```

## Nginx

Check that every subdomain supports HTTPS before enabling `includeSubDomains`. Otherwise omit that directive.

`/etc/nginx/conf.d/zen-type.conf` (http context):

```nginx
# Sign-in takes three requests and renewal about one per hour. The burst covers a class behind one school NAT signing in together.
limit_req_zone $binary_remote_addr zone=zen_type_api:10m rate=60r/m;

# Hashed build assets never change. Everything else revalidates, so a deploy reaches users on their next load.
# Flask sets its own header, and an empty value sends none.
map $uri $zen_type_cache_control {
    ~^/assets/ "public, max-age=31536000, immutable";
    ~^/api/    "";
    default    "no-cache";
}

# shortcut: the site pages run inline scripts whose text differs per page, so they allow 'unsafe-inline'; they take no user input. Move the scripts to files or add hashes to drop it.
map $uri $zen_type_script_src {
    ~^/app/ "'self'";
    default "'self' 'unsafe-inline'";
}

map $uri $zen_type_not_found {
    ~^/(?<zen_type_locale>de|fr|es|cs|sk|pl)/ /$zen_type_locale/404.html;
    default /404.html;
}

geoip2 /var/lib/GeoIP/GeoLite2-Country.mmdb {
    auto_reload 1h;
    $zen_type_country country iso_code;
}

# Generated by `npm run build` from `freeFrom` in the catalog.
map "$zen_type_country:$uri" $zen_type_withheld {
    default 0;
    include /var/www/zen-type.com/web/static_assets/books/restricted.map;
}
```

Inside the HTTPS server block:

```nginx
root /var/www/zen-type.com/web/static_assets;
index index.html;
# A location with its own add_header drops all of these, so keep add_header out of locations.
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header Content-Security-Policy "default-src 'self'; script-src $zen_type_script_src; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://www.googleapis.com; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" always;
add_header X-Content-Type-Options nosniff always;
add_header Cache-Control $zen_type_cache_control always;
error_page 404 $zen_type_not_found;

if ($zen_type_withheld) {
    return 451;
}

location / {
    try_files $uri $uri/ =404;
}

location = /api/country {
    default_type application/json;
    return 200 '{"country":"$zen_type_country"}';
}

location ^~ /api/ {
    access_log off;
    limit_req zone=zen_type_api burst=60 nodelay;
    limit_req_status 429;
    proxy_pass http://127.0.0.1:8000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $remote_addr;
}
```

```sh
nginx -t && systemctl reload nginx
```

Check the headers after a reload:

```sh
curl -sI https://zen-type.com/app/ | grep -iE 'content-security|cache-control'
curl -s -o /dev/null -w '%{http_code}\n' https://zen-type.com/de/missing
```

The second command prints `404`, and the page is the German one.

Check the country restrictions. The first command prints your own country code. The second runs on the server and checks the database with a US address: it prints `"US"`. The third, run from a US connection (a VPN or a US server), prints `451`; from elsewhere it prints `200`.

```sh
curl -s https://zen-type.com/api/country
mmdblookup --file /var/lib/GeoIP/GeoLite2-Country.mmdb --ip 8.8.8.8 country iso_code
curl -s -o /dev/null -w '%{http_code}\n' https://zen-type.com/books/george-orwell-nineteen-eighty-four.html
```

## Monitoring

Point an uptime monitor at `https://zen-type.com/api/health` and at `https://zen-type.com/`. Any service that checks a URL every few minutes works.

`/api/health` returns `200 ok` when Flask reaches PostgreSQL and `503` when it cannot. Nginx returns `502` when Flask is down. Without the backend, Drive sync still works, but it asks the user to sign in again every hour.
