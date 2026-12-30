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

## Flask

```sh
rsync -az backend/{wsgi.py,requirements.txt,schema.sql} deploy@zen-type.com:/var/www/zen-type.com/web/app/
```

On the server:

```sh
cd /var/www/zen-type.com/web/app
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
sudo -u zentype psql -d zentype -v ON_ERROR_STOP=1 -f schema.sql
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
sudo systemctl daemon-reload
sudo systemctl enable --now zen-type.service
```

On upgrade, install requirements and rerun `schema.sql` before restarting. Run `sudo systemctl daemon-reload` after unit changes.

```sh
sudo systemctl restart zen-type.service
```

`/etc/cron.d/zen-type` (local PostgreSQL)

```cron
15 3 * * * zentype /usr/bin/psql -d zentype -v ON_ERROR_STOP=1 -qc 'DELETE FROM drive_sessions WHERE expires_at <= now()'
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

location / {
    try_files $uri $uri/ =404;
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
sudo nginx -t && sudo systemctl reload nginx
```

Check the headers after a reload:

```sh
curl -sI https://zen-type.com/app/ | grep -iE 'content-security|cache-control'
curl -s -o /dev/null -w '%{http_code}\n' https://zen-type.com/de/missing
```

The second command prints `404`, and the page is the German one.

## Monitoring

Point an uptime monitor at `https://zen-type.com/api/health` and at `https://zen-type.com/`. Any service that checks a URL every few minutes works.

`/api/health` returns `200 ok` when Flask reaches PostgreSQL and `503` when it cannot. Nginx returns `502` when Flask is down. Without the backend, Drive sync still works, but it asks the user to sign in again every hour.
