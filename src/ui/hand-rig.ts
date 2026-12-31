// Hand rig for the on-screen keyboard (U20.6): places the U20.5 artwork of a right hand on the keyboard and bends it toward keys.
// Each digit is a chain of rigid segments. Seen from above, a digit turns sideways only at its root, within the limits of
// that joint, and curling it at its knuckles makes it look shorter, which the artwork shows as foreshortening.
// When a key lies beyond what the digit can reach, the whole hand moves instead of the finger stretching.
//
// Keyboard positions are in key units, the artwork in millimetres. The left hand is solved as a right hand
// on a mirrored keyboard, and its drawing is mirrored back.
import { DIGITS, HAND, MILLIMETRES_PER_KEY, type Digit, type HandPose, type Point, type SegmentPose } from './hand-art.ts';

// The fingers lean toward the other hand, because the forearms come in from the sides of the keyboard.
export const HAND_ANGLE = -10;
// How much of each segment's length shows from above, for a digit stretched out flat and for one fully curled.
const STRETCHED = { finger: [.98, .92, .85], thumb: [.98, .95, .9] };
const CURLED = { finger: [.6, .3, .2], thumb: [.8, .6, .5] };
// The middle finger's curl on the home row. The short little finger reaches its home key only when this is curled enough.
const REST_CURL = .65;
// How far each digit may turn at its root from its rest direction, in degrees; positive turns toward the little finger.
const SPREAD_LIMITS: Record<Digit, [number, number]> = { thumb: [-30, 45], index: [-25, 15], middle: [-15, 15], ring: [-15, 15], pinky: [-15, 35] };
// How far the wrist turns the hand from its rest angle, in degrees, when a finger must point further sideways than its knuckle allows.
// It stays small: the wrist is far from the fingers, so each degree sweeps all the fingertips off their keys.
const WRIST_TURN = 12;

/** Where the hand sits on the keyboard: the wrist's position in key units and the hand's turn in degrees, clockwise. */
export interface HandPlacement { origin: Point; angle: number }

const radians = (degrees: number) => degrees * Math.PI / 180;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const rotated = (point: Point, degrees: number): Point => {
	const cos = Math.cos(radians(degrees)), sin = Math.sin(radians(degrees));
	return { x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos };
};

/** Hand coordinates (millimetres) of a keyboard point. */
export function toHand(placement: HandPlacement, point: Point): Point {
	return rotated({ x: (point.x - placement.origin.x) * MILLIMETRES_PER_KEY, y: (point.y - placement.origin.y) * MILLIMETRES_PER_KEY }, -placement.angle);
}

/** Keyboard coordinates (key units) of a hand point. */
export function toKeyboard(placement: HandPlacement, point: Point): Point {
	const turned = rotated(point, placement.angle);
	return { x: placement.origin.x + turned.x / MILLIMETRES_PER_KEY, y: placement.origin.y + turned.y / MILLIMETRES_PER_KEY };
}

/** SVG transform from hand coordinates into keyboard coordinates. */
export function placementTransform(placement: HandPlacement): string {
	return `translate(${placement.origin.x.toFixed(3)} ${placement.origin.y.toFixed(3)}) rotate(${placement.angle.toFixed(2)}) scale(${(1 / MILLIMETRES_PER_KEY).toFixed(5)})`;
}

const foreshortenings = (digit: Digit, curl: number) => {
	const kind = digit === 'thumb' ? 'thumb' : 'finger';
	return STRETCHED[kind].map((stretched, index) => stretched + (CURLED[kind][index]! - stretched) * curl);
};
const reachAt = (digit: Digit, curl: number) => foreshortenings(digit, curl).reduce((sum, share, index) => sum + HAND[digit].segments[index]!.length * share, 0);

/**
 * Turns and curls one digit toward a point in hand coordinates, within its joint limits. `miss` is what remains between
 * its tip and the point, and `turnMissing` is how many degrees more the digit would have to turn than its root allows.
 */
function solveDigit(digit: Digit, target: Point): { pose: SegmentPose[]; miss: Point; turnMissing: number } {
	const { root, restAngle } = HAND[digit];
	const toTarget = { x: target.x - root.x, y: target.y - root.y };
	const [low, high] = SPREAD_LIMITS[digit];
	const wanted = Math.atan2(toTarget.x, -toTarget.y) * 180 / Math.PI - restAngle;
	const spread = clamp(wanted, low, high);
	// Shown length falls linearly with the curl, so the curl that fits a distance follows directly.
	const stretched = reachAt(digit, 0), curled = reachAt(digit, 1);
	const curl = clamp((stretched - Math.hypot(toTarget.x, toTarget.y)) / (stretched - curled), 0, 1);
	const shown = reachAt(digit, curl), angle = radians(restAngle + spread);
	const tip = { x: root.x + shown * Math.sin(angle), y: root.y - shown * Math.cos(angle) };
	return {
		pose: foreshortenings(digit, curl).map((foreshortening, index) => ({ angle: index === 0 ? spread : 0, foreshortening })),
		miss: { x: target.x - tip.x, y: target.y - tip.y },
		turnMissing: wanted - spread,
	};
}

/** The hand at rest: the middle finger, straight and at its rest curl, on its home key. */
export function restPlacement(middleHome: Point): HandPlacement {
	const { root, restAngle } = HAND.middle;
	const shown = reachAt('middle', REST_CURL), angle = radians(restAngle);
	const tip = rotated({ x: root.x + shown * Math.sin(angle), y: root.y - shown * Math.cos(angle) }, HAND_ANGLE);
	return { origin: { x: middleHome.x - tip.x / MILLIMETRES_PER_KEY, y: middleHome.y - tip.y / MILLIMETRES_PER_KEY }, angle: HAND_ANGLE };
}

export interface RiggedHand { placement: HandPlacement; pose: HandPose }

/**
 * Places a right hand for the keys its digits press. `homes` are the digits' rest keys; digits without a target keep
 * their rest pose and move along with the hand. `follow` slides the hand part of the way first, as a typist's hand does;
 * the hand then moves further only as far as a target lies beyond its digit's reach.
 */
export function rigHand(homes: Record<Digit, Point>, targets: Partial<Record<Digit, Point>>, follow: Point = { x: 0, y: 0 }): RiggedHand {
	const rest = restPlacement(homes.middle);
	const restPose: HandPose = Object.fromEntries(DIGITS.map(digit => [digit, solveDigit(digit, toHand(rest, homes[digit])).pose]));
	const reaching = DIGITS.filter(digit => targets[digit]);
	const placement = { origin: { x: rest.origin.x + follow.x, y: rest.origin.y + follow.y }, angle: rest.angle };
	// The wrist turns the hand for what a finger's knuckle cannot turn; thumbs turn without the wrist.
	// Then moving the hand by the remaining miss puts a clamped digit on its target. Both depend on the direction, so a few rounds settle them.
	const turning = reaching.filter(digit => digit !== 'thumb');
	for (let round = 0; round < 8 && reaching.length; round++) {
		if (turning.length) {
			const turnMissing = turning.reduce((sum, digit) => sum + solveDigit(digit, toHand(placement, targets[digit]!)).turnMissing, 0) / turning.length;
			placement.angle = clamp(placement.angle + turnMissing, HAND_ANGLE - WRIST_TURN, HAND_ANGLE + WRIST_TURN);
		}
		const misses = reaching.map(digit => solveDigit(digit, toHand(placement, targets[digit]!)).miss);
		const miss = rotated({ x: misses.reduce((sum, each) => sum + each.x, 0) / misses.length, y: misses.reduce((sum, each) => sum + each.y, 0) / misses.length }, placement.angle);
		if (Math.hypot(miss.x, miss.y) < .05) break;
		placement.origin = { x: placement.origin.x + miss.x / MILLIMETRES_PER_KEY, y: placement.origin.y + miss.y / MILLIMETRES_PER_KEY };
	}
	const pose: HandPose = { ...restPose };
	for (const digit of reaching) pose[digit] = solveDigit(digit, toHand(placement, targets[digit]!)).pose;
	return { placement, pose };
}
