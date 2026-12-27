# Real Drive takeout check (2026-12-27)

Input: `takeout-2026-12-27.zen-type.zip` in the repo root (user's real Drive data). Extracted to `~/temp/<project>/takeout/`. Scripts there: `check_files.ts` (decodes each file with `decodeBackup`, the sync code path), `count_keys.ts` (key presses from raw chunks).

## Results
- Archive: 8 raw Drive files, as stored (S6.13 decision). Every file decodes with `decodeBackup`.
  - History files of 5 installations, one position file, one books file (empty: books=0 covers=0).
  - Two Drive files share the name `zen-type-history-ff16b58d-…`; takeout kept both with the `-<fileId>` suffix, as designed.
- Schemas: 3 files are schema 5 (exported 2026-12-21 to 12-23), 5 files are schema 6.
- Convergence: the newest history (80f1c922, schema 6, exported 2026-12-27) holds every session (93) and raw chunk (685) of all other files, including the schema 5 ones. Installations f2372a64 and 9627eeb9 hold the same 93/685. So live sync merged real data across devices and across the schema 5 to 6 upgrade (S6.8, S6.11).
- History covers 2026-12-17 to 2026-12-27 (10 days, 13,398 keystrokes): too short for S4.5 (needs four weeks).
- Restore backup rejects a single sync file: "V zálohe chýbajú úložiská: books, chapters, …". Expected, since sync files are not full backups.

## Finding
- Duplicate history file for installation ff16b58d: an older schema 5 file (exported 2026-12-23 13:48) and a newer schema 6 file. `sync()` finds the upload target with `files.find(name)`, so the other copy is never updated or removed. Harmless for merging (sessions dedupe), but it stays on Drive. Likely cause: two uploads created a file before either saw the other (two tabs, or a race). Not fixed; listed as a roadmap suggestion.
- Old book ids in sessions (`alice-in-wonderland`, `pride-and-prejudice`) next to current ids. User: fine, a book was removed and another added.

## Duplicate fix (S6.14)
- Root cause: every open tab mounts `GoogleSync` and shares the session and installation id through localStorage. When one tab connects, the others start syncing from the storage event. Each tab has its own `Drive` object; on a Drive without the file, both list, find nothing and both POST. Each tab then cached its own copy, so both copies were updated until one tab closed. That matches the takeout: both copies existed, the older one last written 2026-12-23 13:48.
- Reproduced in `scripts/drive.check.ts` (new two-tab scenario in one browser context): without the lock it failed 2/2 with "Two tabs created two history files".
- Fix:
  - `GoogleSync.svelte`: `drive.sync` runs inside `navigator.locks.request('zen-type-drive-sync')`, so a tab lists only after another tab's upload finished.
  - `drive.ts` `sync()`: all tabs pick the copy with the smallest id (history, position, books). After a successful upload, `deleteMerged` deletes extra copies whose current version this sync merged. This heals existing Drives, which all users with two tabs may have.
  - A failed history upload clears the cached file, so the next sync lists again, for example when another tab deleted that copy.
- Not changed: `savePosition` (on tab close) still creates a position file when the object has not listed yet; the next sync removes such a copy.
- Checks: `node scripts/drive.check.ts` passed 2/2 with the fix (all old scenarios plus the new one); tsc and svelte-check clean.
