# Drive takeout (S6.13)

## Change
- `src/ui/drive.ts`: `Drive.takeout()` lists every `appDataFolder` file (all installations), downloads each with `?alt=media` and zips the bytes unchanged with fflate `zipSync` (level 0, files are already gzip). Entry names are the Drive file names as stored, without extensions. A duplicate name gets `-<file id>` appended.
- `src/ui/GoogleSync.svelte`: "Download Drive data" small ghost button above "Delete Drive data", only while connected, disabled while busy. Renews the token like the delete path. Downloads `takeout-<day>.zen-type.zip`. A sync that arrives during the download sets `resync` and runs afterwards.
- Translations for cs, de, es, fr, sk added after `npx wuchale`.
- `scripts/drive.check.ts`: after closing the other devices, downloads the takeout, unzips it and compares names and bytes with the mock Drive files.

## State
- `npx tsc --noEmit` clean. `node scripts/drive.check.ts` passes.
- Not checked: real Google Drive download, button look in a real browser (light and dark).
- Limit: the whole archive is built in memory (shortcut comment in `takeout()`).
