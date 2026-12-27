#!/bin/sh
# Runs the Flask API behind the Vite dev server, so Google Drive sync works locally.
# Needs the backend settings in the environment (see INSTALL.md, "Local development") and a running PostgreSQL.
set -eu
cd "$(dirname "$0")/.."
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f backend/schema.sql
backend/.venv/bin/flask --app backend/wsgi.py run --host 127.0.0.1 --port 8000 &
api=$!
trap 'kill $api 2>/dev/null' EXIT INT TERM
npm run dev -- --port 5173 --strictPort
