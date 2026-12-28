# 2026-12-28 Stability metric (E5.3)

## Done
- New test `fuzz: marks of already-passed characters rarely change` in `src/engine/engine.fuzz.test.ts`.
- After each typed key, takes `view(previous anchor, max(cursor, previous cursor))` and compares op (masked with `OP_MASK`) at every position before the previous cursor with the previous view. Backspace resets the comparison (erased positions change legitimately).
- Counts flips per typed key, flips more than 3 chars behind the cursor, and max distance. Prints them with `t.diagnostic`.
- Thresholds: all flips <= 6% of keys, far flips <= 1.2% of keys.

## State
- Typist 200k actions, 5% errors, typing map, Pride and Prejudice fixture.
- Seeds 7, 11, 23, 99: flips 5.15 to 5.27% of keys, far 0.83 to 0.95%, max distance 132 to 155 (resync).
- Test runs on seed 7, about 0.4 s. All 5 fuzz tests pass; `npx tsc --noEmit` clean.

## Notes
- Prototype reported 2.0% because it skipped the char just before the new cursor. The new metric counts it: most near flips are the known tie re-resolution (`s` to `-` or `s` to match one key later).
- Far share (0.9%) matches the prototype (1.0%).
- First version over-counted (28%): after a backspace reset the previous view started at the cursor, and the loop compared positions outside it. Fixed by starting at `max(current.from, previous.from)`.
