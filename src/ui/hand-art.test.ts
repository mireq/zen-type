import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HAND, placeSegments } from './hand-art.ts';

const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);

test('each segment starts where the previous one ends', () => {
	const placed = placeSegments({ index: [{ angle: 10, foreshortening: .8 }, { angle: -5, foreshortening: .5 }] });
	for (const [position, part] of placed.entries()) {
		if (part.index === 0) assert.deepEqual(part.joint, HAND[part.digit].root);
		else assert.deepEqual(part.joint, placed[position - 1]!.end);
	}
});

test('a flat straight finger reaches its full length along its rest angle, and foreshortening shortens it', () => {
	const middle = HAND.middle, length = middle.segments.reduce((sum, segment) => sum + segment.length, 0);
	const flatTip = placeSegments().find(part => part.digit === 'middle' && part.index === 2)!.end;
	close(flatTip.x, middle.root.x);
	close(flatTip.y, middle.root.y - length);
	const half = { angle: 0, foreshortening: .5 };
	const curledTip = placeSegments({ middle: [half, half, half] }).find(part => part.digit === 'middle' && part.index === 2)!.end;
	close(curledTip.y, middle.root.y - length / 2);
	// Angles add up along the finger: two quarter turns point the last segment backward.
	const turned = placeSegments({ middle: [{ angle: 90, foreshortening: 1 }, { angle: 90, foreshortening: 1 }] }).filter(part => part.digit === 'middle');
	close(turned[2]!.end.y - turned[2]!.joint.y, middle.segments[2]!.length);
});
