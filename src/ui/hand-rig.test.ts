import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HAND, placeSegments, type Digit, type Point } from './hand-art.ts';
import { rigHand, toKeyboard, type RiggedHand } from './hand-rig.ts';

// A right hand on the US home row: J K L ; with the thumb on Space.
const homes: Record<Digit, Point> = { index: { x: 8.25, y: 2.5 }, middle: { x: 9.25, y: 2.5 }, ring: { x: 10.25, y: 2.5 }, pinky: { x: 11.25, y: 2.5 }, thumb: { x: 7.6, y: 4.5 } };

const tipOf = (hand: RiggedHand, digit: Digit) => toKeyboard(hand.placement, placeSegments(hand.pose).find(part => part.digit === digit && part.index === 2)!.end);
const distance = (first: Point, second: Point) => Math.hypot(first.x - second.x, first.y - second.y);

test('at rest the fingers sit on their home keys', () => {
	const hand = rigHand(homes, {});
	for (const digit of ['index', 'middle', 'ring', 'pinky'] as const) assert.ok(distance(tipOf(hand, digit), homes[digit]) < .05, `${digit} is off its home key`);
});

test('a near key bends the finger and leaves the hand in place', () => {
	const rest = rigHand(homes, {});
	const hand = rigHand(homes, { index: { x: 7.25, y: 2.5 } });
	assert.ok(distance(tipOf(hand, 'index'), { x: 7.25, y: 2.5 }) < .01);
	assert.deepEqual(hand.placement, rest.placement);
	assert.ok(hand.pose.index![0]!.angle < 0, 'the index finger turns toward the thumb');
});

test('a far key moves the hand, and no joint passes its limit', () => {
	const backspace = { x: 14.25, y: .5 };
	const rest = rigHand(homes, {});
	const hand = rigHand(homes, { pinky: backspace });
	assert.ok(distance(tipOf(hand, 'pinky'), backspace) < .01);
	assert.ok(hand.placement.origin.x > rest.placement.origin.x + .5, 'the hand slides toward the key');
	assert.ok(hand.pose.pinky![0]!.angle <= 35 + 1e-9);
	// Fingers that do not reach keep their rest pose and move with the hand.
	assert.deepEqual(hand.pose.middle, rest.pose.middle);
	assert.ok(HAND.pinky.segments.every((_, index) => hand.pose.pinky![index]!.foreshortening <= 1));
});
