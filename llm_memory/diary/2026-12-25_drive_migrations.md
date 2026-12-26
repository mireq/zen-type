# 2026-12-25 Drive schema migrations (S6.11)

## Problem
Drive sync threw "Drive data needs a schema upgrade." for every snapshot whose header `schemaVersion` differed from `DB_VERSION`. The user's Drive data was uploaded by an older app (likely schema 5, before the `pdfs` store of version 6).

## Change
- `src/store/storage.ts`: staging-database upgrade moved out of `importBackup` into `upgradeStores(stores, schemaVersion, complete)`. Backup import calls it with `complete = true` (still rejects missing stores). Behavior of import unchanged.
- New export `upgradeSnapshot(stores, schemaVersion, books)`: returns stores unchanged at `DB_VERSION`; otherwise runs `migrations` in a staging DB, keeps only `BOOK_STORES` or `HISTORY_STORES`, and filters `meta` to `SYNCED_META_PREFIXES`. Stores an old snapshot lacks (for example `pdfs`) come back empty, so `mergeSnapshot` accepts them.
- `src/ui/drive.ts` `sync`: calls `upgradeSnapshot` before book validation and merge, instead of throwing.
- Test: `src/store/storage.idb.test.ts` "sync snapshots from an older schema upgrade before they merge (S6.11)".

## State
- `storage.idb.test.ts` 8/8 pass, `backup.idb.test.ts` 11/11 pass, `npx tsc --noEmit` clean.
- Not checked: live sync against the user's real Drive data.
- Old Drive files stay at their old schema until this installation uploads again; other installations upgrade them on every read (cost: one staging DB per old file per sync, skipped while the file version is unchanged).

# Delete Drive data (S6.12)

## Change
- `src/ui/drive.ts`: `Drive.deleteAll()` lists every `appDataFolder` file (all installations) and sends `DELETE` per file (permanent, no trash).
- `src/ui/GoogleSync.svelte`: "Delete Drive data" small ghost button in the sync dialog, only while connected and not busy. Opens a second `<dialog role="alertdialog">` with a `notice--error` warning and Cancel / Delete buttons (`form method="dialog"`, `onclose` reads `returnValue`, same pattern as the Library remove dialog).
- After deletion: `disconnect()` first (stops timers so nothing uploads again), success status, then `logout()`. A sync running at confirm time blocks the delete with "Wait for the sync to finish, then delete again."
- Translations for de, fr, es, cs, sk added after `npx wuchale`.
- `scripts/drive.check.ts`: mock handles `DELETE`; check cancels once (files stay), deletes, expects 0 files, logged-out state and cleared cookies.

## State
- `LANG=en_US.UTF-8 LANGUAGE=en LC_ALL=en_US.UTF-8 node scripts/drive.check.ts` passes. Without an English locale it fails at the first login: Chrome follows the system Slovak locale and button names do not match (unrelated to this change).
- `npx tsc --noEmit` clean.
- Not checked: dialog look in a real browser (light and dark), real Google Drive `DELETE`.
- Limit: other devices still logged in re-upload their data on their next sync; the alert says so.

# Browser checks follow the system locale

- Cause: the app (`src/main.ts`) and the root redirect pick the language from `navigator.languages`. Chrome on Linux takes it from `LANG`/`LANGUAGE`/`LC_ALL`, not from `--lang` (tried, ignored).
- Fix: `chromium.launch` / `launchPersistentContext` get `env: { ...process.env, LANG: 'en_US.UTF-8', LANGUAGE: 'en', LC_ALL: 'en_US.UTF-8' }` in `drive.check.ts`, `a11y.check.ts`, `offline.check.ts`, `pagination.check.ts`.
- `drive.check.ts` passes under the system `sk_SK.utf8` locale.
- The other three fail the same way with an English shell locale too, so these failures are unrelated to the locale:
	- `a11y.check.ts`: axe color-contrast on `.segmented__count` in the Library segmented control.
	- `offline.check.ts:35`: no button named `Download` (exact).
	- `pagination.check.ts:163`: `#typing-setup` never becomes visible.

# Stale browser checks fixed

- `a11y.check.ts`: `.segmented__count` had `opacity: .7` over `--color-ink-muted` and failed axe color-contrast. Replaced with `font-weight: 400` in `src/style.css` and `presentation/styles.css`.
- Built-in book id `pride-and-prejudice` became `jane-austen-pride-and-prejudice`. Updated in `offline.check.ts`, `pagination.check.ts`, `reader.bench.ts`, `src/reader.browser-check.ts` (`pride-and-prejudice-demo` unchanged; `books.test.ts` mocks fetch, left as is).
- The Svelte settings and setup rewrite (`9364dd5`) dropped `data-visibility`, `value`, `data-colors`, `data-mode`, `data-pace`, `data-choice`, `#show-position` and `#hide-position`. `pagination.check.ts` and `reader.bench.ts` now select by role and English label (`choice(group, button)` helper; spinbutton and combobox with `includeHidden`). No test-only attributes added back to the UI.
- `reader.bench.ts` also got the English browser env.

## State
- Pass: `a11y.check.ts`, `offline.check.ts`, `pagination.check.ts`, `drive.check.ts`; `npx tsc --noEmit` clean.
- `reader.bench.ts` runs again (before, it crashed on the missing book file) but fails its budget: input-to-paint p95 34.3, 38.9 and 41.4 ms over 3 runs against the 33 ms limit. Main-thread work p95 is 1.3 to 1.6 ms (budget 8 ms) and the engine 0.05 ms, so the delay is outside the app's script work. Not investigated.
- `src/reader.browser-check.ts` not run.
