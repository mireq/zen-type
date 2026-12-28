// Per-keystroke engine timing on a simulated typist, shared by the Node bench and the browser bench page.
import { Engine } from './engine.ts';
import { typist } from './typist.ts';
import typingMap from './typing-map.json' with { type: 'json' };

const VIEW_BEFORE = 200; // chars rendered behind the cursor
const VIEW_AFTER = 50;
const SEED = 42;

export const SCENARIOS = [
	['3% errors', typingMap, 0.03],
	['10% errors', typingMap, 0.1],
	['1:N stress 3%', { ...typingMap, w: ['vv'], '—': ['--'] }, 0.03],
] as const;

export interface BenchResult {
	name: string;
	keys: number;
	/** Milliseconds per keystroke, sorted ascending. */
	key: Float64Array;
	/** Keystroke plus live view, milliseconds, sorted ascending. */
	frame: Float64Array;
}

/** Quantile of a sorted array, in microseconds. */
export const quantileUs = (sorted: Float64Array, fraction: number): number => sorted[Math.floor(fraction * (sorted.length - 1))]! * 1000;

export function runScenario(text: string, count: number, [name, alternatives, errorRate]: (typeof SCENARIOS)[number]): BenchResult {
	const actions = typist(text, 0, count, SEED, { alternatives, errorRate });
	const e = new Engine(text, { chapter: [0, text.length], alternatives });
	const key = new Float64Array(actions.length);
	const frame = new Float64Array(actions.length);
	for (const [k, a] of actions.entries()) {
		const t0 = performance.now();
		if (a.key === '\b') {
			e.backspace(k);
		}
		else {
			e.key(a.key, k);
		}
		const t1 = performance.now();
		const c = e.cursor();
		e.view(c - VIEW_BEFORE, c + VIEW_AFTER);
		const t2 = performance.now();
		e.drain();
		key[k] = t1 - t0;
		frame[k] = t2 - t0;
	}
	key.sort();
	frame.sort();
	return { name, keys: actions.length, key, frame };
}
