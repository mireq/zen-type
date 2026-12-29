# 2026-12-29 Erased slip kinds

Problem: session dialog § 3 "Kinds of slips" said "No slips in this session." with 37 slips. Slips fixed by backspace before commit counted in `errors` but had no `errorsByType` entry.

Done:
- `engine.ts`: per-position ops bits 4-6 hold `ERASED_KIND` (UNKNOWN 0, SUB 1, INS 2, EXTRA_SPACE 3, TRANS 4) of the first erased wrong key. Set in `markErased` from `erase()` (open region) and `uncommit()` (committed keys). `setOp` and `uncommit` keep the bits. `view()` masks them out (`OP_MASK | ERASED`). `OpEvent.erasedKind` added.
- `rawlog.ts`: op header bit 6 = erased kind follows as varint after typed codepoint. Bit 7 reserved. Old chunks decode with kind 0. `OpRecord.erasedKind`; recorder and rebuild pass it.
- `stats.ts`: `addPosition` takes `erasedType`; counted in `errorsByType` only with the first ERRORED flag, so retype and rewind stay at one error per position.
- `SessionDialog.svelte`: slips > 0 with no kinds shows "Slips fixed by backspace before this version have no recorded kind."; translated in all 5 locales.
- Tests: stats (erased in open region plus erased behind anchor, retype not counted again), rawlog round-trip with kinds, bit 7 reserved, engine event shape. Engine, fuzz, reader, store tests and `tsc` pass.

Limits:
- Erased extra char classifies as SUB: without the next key the DP ties INS and SUB and picks SUB. So erased insertion and extra space rarely appear.
- Data saved before this change stays without kinds; a rebuild does not recover them (raw ops lack the kind).
- Not checked in the browser UI.

## Erased substitutions in the confusion matrix

- Engine: `ChapterState.erasedCodes?: { pos, code }` holds the erased wrong char of a first-erased SUB position until its emit; `takeErasedCode` removes it at emit. `OpEvent.erasedTyped`.
- Progress record: optional `erasedCodes { pos: Uint32Array, code: Uint16Array }`, saved only when not empty; a malformed list is dropped, not the state. No schema bump.
- Raw ops: after the erased kind varint, an erased SUB adds a varint char code. Recorder and rebuild pass it.
- Stats: confusion counts `erasedTyped` when the commit has no error type and the erased kind is substitution. The shortcut comment is gone.
- Tests: confusion pairs for erased-before and erased-after commit, a reload between erase and commit through `toRecord`/`fromRecord`, raw round-trip. Engine, fuzz, store tests and `tsc` pass.
- Limit: data saved before this change gives no erased chars.
