// Seeded fuzz on real book text (fixtures: Standard Ebooks Pride and Prejudice, CC0, rough paragraph text).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Engine, ERASED, OP, OP_MASK, type View } from './engine.ts';
import { typist } from './typist.ts';
import typingMap from './typing-map.json' with { type: 'json' };

const text = readFileSync(new URL('../../fixtures/pride-and-prejudice.txt', import.meta.url), 'utf8');
const ERROR_WINDOW = 16; // keys after an error during which the cursor may be off
const MAX_SKIP_LAG = 128; // keys after skipped text until the cursor is back
const FAR_FLIP_DISTANCE = 3; // chars behind the cursor; nearer flips are tie re-resolution the user barely sees
// Regression thresholds per typed key; measured 5.2% and 0.9% at 5% errors (seeds 7, 11, 23, 99).
const MAX_FLIP_SHARE = 0.06;
const MAX_FAR_FLIP_SHARE = 0.012;

const runs = [
	{ name: '3% errors', alternatives: typingMap, errorRate: 0.03 },
	{ name: '10% errors', alternatives: typingMap, errorRate: 0.1 },
	{ name: '1:N stress', alternatives: { ...typingMap, w: ['vv'], '—': ['--'] }, errorRate: 0.03 },
];

for (const { name, alternatives, errorRate } of runs) {
	test(`fuzz ${name}: cursor within 2 of truth outside error windows`, () => {
		const actions = typist(text, 0, 200000, 2, { alternatives, errorRate });
		const e = new Engine(text, { chapter: [0, text.length], alternatives });
		let lastError = -Infinity;
		let skipAt = -1;
		actions.forEach((a, k) => {
			if (a.error) {
				lastError = k;
			}
			if (a.skip) {
				skipAt = k;
			}
			if (a.key === '\b') {
				e.backspace(k);
			}
			else {
				e.key(a.key, k);
			}
			const d = Math.abs(e.cursor() - a.truth);
			if (skipAt >= 0) {
				if (d <= 2) {
					skipAt = -1;
				}
				else {
					assert.ok(k - skipAt <= MAX_SKIP_LAG, `no recovery ${k - skipAt} keys after skip at key ${skipAt}`);
				}
			}
			else if (k - lastError > ERROR_WINDOW) {
				assert.ok(d <= 2, `key ${k}: cursor ${e.cursor()}, truth ${a.truth}`);
			}
		});
	});
}

test('fuzz: holding backspace wipes a typed chapter to its start', () => {
	const chapter: [number, number] = [5000, 25000];
	const actions = typist(text, chapter[0], 30000, 7, { alternatives: typingMap, errorRate: 0.05 });
	const e = new Engine(text, { chapter, alternatives: typingMap });
	let kept = 0;
	for (const [k, a] of actions.entries()) {
		if (a.key === '\b') {
			e.backspace(k);
			kept--;
		}
		else {
			e.key(a.key, k);
			kept++;
		}
	}
	assert.ok(e.cursor() > chapter[1] - 100);
	e.drain();
	let presses = 0;
	while (e.backspace(0)) {
		presses++;
	}
	assert.equal(presses, kept);
	assert.equal(e.cursor(), chapter[0]);
	assert.ok(e.view(...chapter).ops.every((x) => (x & ~ERASED) === OP.NONE));
	assert.deepEqual(e.drain().ops, [{ type: 'rewind', pos: chapter[0] }]);
	const st = e.state();
	assert.equal(st.keys.pos.length, 0);
	assert.equal(st.open.code.length, 0);
});

test('fuzz: marks of already-passed characters rarely change', (t) => {
	const actions = typist(text, 0, 200000, 7, { alternatives: typingMap, errorRate: 0.05 });
	const e = new Engine(text, { chapter: [0, text.length], alternatives: typingMap });
	let previous: View | null = null;
	let previousCursor = 0;
	let typedKeys = 0;
	let flips = 0;
	let farFlips = 0;
	let maxDistance = 0;
	for (const [k, a] of actions.entries()) {
		if (a.key === '\b') {
			e.backspace(k);
			previous = null; // erased positions change legitimately
			continue;
		}
		e.key(a.key, k);
		typedKeys++;
		const cursor = e.cursor();
		// Positions before the previous anchor were committed then and never change.
		const current = e.view(previous?.anchor ?? cursor, Math.max(cursor, previousCursor));
		if (previous) {
			for (let position = Math.max(current.from, previous.from); position < previousCursor; position++) {
				if ((previous.ops[position - previous.from]! & OP_MASK) !== (current.ops[position - current.from]! & OP_MASK)) {
					flips++;
					const distance = cursor - position;
					if (distance > FAR_FLIP_DISTANCE) {
						farFlips++;
					}
					maxDistance = Math.max(maxDistance, distance);
				}
			}
		}
		previous = current;
		previousCursor = cursor;
	}
	const flipShare = flips / typedKeys;
	const farFlipShare = farFlips / typedKeys;
	t.diagnostic(`${typedKeys} keys: flips ${(100 * flipShare).toFixed(2)}% of keys, more than ${FAR_FLIP_DISTANCE} behind ${(100 * farFlipShare).toFixed(2)}%, max distance ${maxDistance}`);
	assert.ok(flipShare <= MAX_FLIP_SHARE, `flips ${flipShare}`);
	assert.ok(farFlipShare <= MAX_FAR_FLIP_SHARE, `far flips ${farFlipShare}`);
});
