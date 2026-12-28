// Engine timing in the browser on the target devices. Open /engine-bench.html?keys=N from the dev server.
import { quantileUs, runScenario, SCENARIOS } from './engine/bench.ts';

const FRAME_P99_BUDGET_US = 1000; // product budget per key; the Node bench gate is far stricter
const RUNS = 2; // the first run includes JIT warm-up
const DEFAULT_KEYS = 100000;

const output = document.querySelector<HTMLElement>('#result')!;
const lines: string[] = [];
const print = (line: string): void => {
	lines.push(line);
	output.textContent = lines.join('\n');
};

// Browsers coarsen performance.now (about 5 to 100 us, 1 ms in Firefox without isolation); report it so the numbers can be judged.
function timerResolutionUs(): number {
	let smallest = Infinity;
	for (let sample = 0; sample < 50; sample++) {
		const start = performance.now();
		let next = performance.now();
		while (next === start) next = performance.now();
		smallest = Math.min(smallest, next - start);
	}
	return smallest * 1000;
}

async function main(): Promise<void> {
	const count = Number(new URLSearchParams(location.search).get('keys') ?? DEFAULT_KEYS);
	const text = await (await fetch('fixtures/pride-and-prejudice.txt')).text();
	print(navigator.userAgent);
	print(`cores ${navigator.hardwareConcurrency}, isolated ${crossOriginIsolated}, timer resolution ${timerResolutionUs().toFixed(1)} us, text ${text.length} chars`);
	let failed = false;
	for (let run = 1; run <= RUNS; run++) {
		for (const scenario of SCENARIOS) {
			// Let the page paint the previous line before the next blocking run.
			await new Promise((resolve) => setTimeout(resolve, 50));
			const { name, keys, key, frame } = runScenario(text, count, scenario);
			const ok = quantileUs(frame, 0.99) < FRAME_P99_BUDGET_US;
			failed ||= !ok;
			const q = (sorted: Float64Array): string => [0.5, 0.99, 0.999, 1].map((fraction) => quantileUs(sorted, fraction).toFixed(1)).join(' | ');
			print(`${ok ? 'ok  ' : 'FAIL'} run ${run} ${name}, ${keys} keys; p50 | p99 | p99.9 | max (us)`);
			print(`     key        ${q(key)}`);
			print(`     key + view ${q(frame)}`);
		}
	}
	print(failed ? 'FAIL: key + view p99 at or above 1 ms' : 'ok: key + view p99 below 1 ms');
	document.body.dataset.done = failed ? 'fail' : 'ok';
}

main().catch((error: unknown) => {
	print(`error: ${String(error)}`);
	document.body.dataset.done = 'error';
});
