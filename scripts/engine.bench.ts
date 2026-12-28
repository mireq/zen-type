// Per-keystroke engine timing on real book text. Run: npm run bench [-- keys]
// Fails (exit 1) when key p99 >= 10 us or key + view p99.9 >= 100 us.
import { readFileSync } from 'node:fs';
import { quantileUs, runScenario, SCENARIOS } from '../src/engine/bench.ts';

const KEY_P99_US = 10;
const FRAME_P999_US = 100;

const text = readFileSync(new URL('../fixtures/pride-and-prejudice.txt', import.meta.url), 'utf8');
const count = Number(process.argv[2] ?? 300000);

const quantiles = (xs: Float64Array): string => {
	const q = (f: number): string => quantileUs(xs, f).toFixed(1);
	return `p50 ${q(0.5)} | p99 ${q(0.99)} | p99.9 ${q(0.999)} | max ${q(1)}`;
};

let failed = false;
console.log(`text ${text.length} chars, node ${process.version}`);
for (const scenario of SCENARIOS) {
	const { name, keys, key, frame } = runScenario(text, count, scenario);
	const ok = quantileUs(key, 0.99) < KEY_P99_US && quantileUs(frame, 0.999) < FRAME_P999_US;
	failed ||= !ok;
	console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}, ${keys} keys (us)`);
	console.log(`     key        ${quantiles(key)}`);
	console.log(`     key + view ${quantiles(frame)}`);
}
process.exitCode = failed ? 1 : 0;
