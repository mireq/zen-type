# 2026-12-28 Browser engine bench (E5.5)

## Done
- `src/engine/bench.ts`: shared bench loop (`SCENARIOS`, `runScenario`, `quantileUs`), moved out of `scripts/engine.bench.ts`. Node bench output and gates unchanged.
- `engine-bench.html` + `src/engine.browser-bench.ts`: runs the 3 scenarios twice (run 1 includes JIT warm-up), prints user agent, cores, isolation, measured timer resolution, p50/p99/p99.9/max for key and key + view. Gate: key + view p99 < 1 ms. Sets `body[data-done]` to `ok`, `fail` or `error`. `?keys=N`, default 100000.
- `vite.config.ts`: serve-only plugin `isolateEngineBench` sends COOP/COEP only for `/engine-bench.html`, so `performance.now` gets fine resolution. Not global: isolation breaks third-party popups (Drive sign-in).
- Scratch runner: `~/temp/-home-mirec-Documents-Praca-python-marathype-web/engine-browser-bench/run.ts` (Chrome by Playwright, Firefox by raw WebDriver BiDi over `--remote-debugging-port`).

## State (dev machine: 4-core AMD EPYC server, headless, 100k keys)
- Node 26 bench still passes: key + view p99 8.9 to 12.1 us.
- Chrome 159.0.8154.112, isolated, values in 5 us steps: key + view p99 10 to 15 us, p99.9 20 to 40 us, max 1.3 to 5.6 ms.
- Firefox 162.0.2, isolated, 20 us resolution: key + view p99 20 us (one tick), p99.9 20 to 40 us, max 3.5 to 5.3 ms.
- Max values are single pauses (GC or JIT), one per scenario, under one 16 ms frame.

## Build
- `engine-bench.html` is a build input; plugin `engineBench` (was `isolateEngineBench`) emits `dist/fixtures/pride-and-prejudice.txt`, outside `assets/`, so the app service worker does not precache it. The page fetches the text by a relative path, which works in dev and in dist. The 3 kB bench chunk is in `assets/` and is precached by the app worker.
- `vite preview` of dist, 20k keys: Chrome passes (not isolated, 100 us timer), Firefox passes (not isolated, 1 ms timer; still valid for the 1 ms gate, see correction below).

- After E5.5 closed, the user asked to remove the bench from the build: the build input and fixture emit are gone. The page stays dev-only, with the serve-only plugin `isolateEngineBench` for COOP/COEP.

## User run, uploaded dist
- Chrome 159, Linux, 16 cores, not isolated (100 us timer), 100k keys: all 6 runs ok. Key and key + view p50 0, p99 and p99.9 one tick (100 us, so under about 200 us). Max key 500 to 600 us, key + view 1.6 to 3.1 ms. Run 1 and run 2 equal.
- Firefox 162, same machine, not isolated (1 ms timer), 100k keys: all 6 runs ok. Key + view p50 and p99 0, p99.9 1000 us, max 4 to 5 ms.
- Correction: a 1 ms timer still proves the 1 ms gate. Every key of 1 ms or more crosses a tick, so p99 = 0 means under 1% of keys reach 1 ms. The share of keys that cross a tick is about mean time / 1 ms. Here it is between 0.1% and 1%, so the mean key + view is about 1 to 10 us. COOP/COEP headers on the host are optional: they only give finer numbers.
- Android 10 phone, Chrome 159, 8 cores, not isolated (100 us timer), 100k keys: all 6 runs ok. Key + view p50 0, p99 100 us (under about 200 us), p99.9 100 to 200 us, max 1.2 to 8.2 ms (one pause per run; about one frame at 120 Hz).
- The user confirmed the 16-core machine is the target laptop, and an old one. E5.5 closed: all target browsers pass the 1 ms gate.

## Remaining
- Run on the mid-range laptop (Chrome and Firefox) and the Android phone: `npx vite --host`, open `http://<LAN IP>:5173/engine-bench.html`.
- Warning: plain http over LAN is not a secure context, so the phone page is not isolated. Chrome Android then has about 100 us resolution (enough for the 1 ms gate). Firefox Android would have 1 ms, still enough for the 1 ms gate.
