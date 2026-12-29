# Progress mirror fix

Follow-up of [chapter progress](2026-12-17_reader_navigation.md): a reload once restored 48 of 60 typed chars, and a user's chapter lost its position.

Cause, in `stateFromMirror` (`src/store/storage.ts`). The localStorage mirror wins when unload cuts the IndexedDB flush short. It had two defects:
- It saved only the committed `anchor`. The engine commits behind the cursor, so the uncommitted tail was lost on restore.
- It restored with `skippedState`, so every earlier typed char in the chapter showed as skipped, although the IndexedDB record still held it.

Fix:
- `mirrorJson` also saves `offset` (the cursor).
- `stateFromMirror` resumes at `offset`, or at `anchor` for mirrors written before this change.
- It uses `restartedState(fromRecord(record))`, which keeps the committed typing of the stored record.

Checks: `node --test src/store/storage.test.ts` passed 13 of 13, with the mirror test rewritten for cursor, kept typing and old mirrors. `npx tsc --noEmit` was clean.

Not done:
- No browser check of a real cut-short reload.
- Uncommitted keys of the stored record (`open`) and ops between the stored and the mirror position show as skipped. Their statistics are lost, but the position is kept.
- The mirror is still written only on flush (200 commits, 5 s idle, hidden, pagehide, blur). A browser crash without `pagehide` loses up to that much.
- The user's chapter from 2026-12-17 cannot be recovered now.
