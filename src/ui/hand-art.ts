// Hand artwork for the on-screen keyboard (U20.5): a right hand seen from above, drawn by us from average adult hand
// proportions, so no third-party artwork or credit is involved. The palm and every finger segment are separate shapes
// in their own local frame, so the hand rig (U20.6) only has to place each segment at its joint.
//
// Units are millimetres, because hand measurements are published in them; a standard key is 19.05 mm wide.
// The origin is the middle of the wrist, and the fingers point toward negative y (up on screen).
// The left hand is the mirror image: draw it inside `scale(-1 1)`.

export const MILLIMETRES_PER_KEY = 19.05;

export interface Point { x: number; y: number }

export type Digit = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';
export const DIGITS: readonly Digit[] = ['thumb', 'index', 'middle', 'ring', 'pinky'];

/**
 * One bone of a digit with its soft tissue: the length from its joint to the next joint and its width at both ends.
 * A last segment ends at the middle of the fingertip pad, the point that presses a key; the pad reaches past it.
 */
export interface Segment { length: number; baseWidth: number; endWidth: number }

export interface DigitArt {
	/** The joint where the digit leaves the palm: the knuckle for fingers, the wrist joint for the thumb. */
	root: Point;
	/** Direction at rest in degrees, clockwise from straight ahead. */
	restAngle: number;
	segments: Segment[];
}

// Segment lengths follow the published phalanx length ratios plus soft tissue, for a hand of about 19.5 cm
// from wrist crease to the tip of the middle finger and 8.5 cm across the knuckles.
export const HAND: Record<Digit, DigitArt> = {
	// The thumb's first segment is its metacarpal, which forms the ball of the thumb seen from above.
	// It is at the long end of the usual range, so a thumb resting on Space reaches it while the fingers rest on the home row.
	thumb: { root: { x: -21, y: -27 }, restAngle: -46, segments: [{ length: 47, baseWidth: 28, endWidth: 22 }, { length: 33, baseWidth: 21.5, endWidth: 20 }, { length: 18, baseWidth: 20, endWidth: 18.5 }] },
	index: { root: { x: -25, y: -91 }, restAngle: -4, segments: [{ length: 43, baseWidth: 18.5, endWidth: 17 }, { length: 25, baseWidth: 17, endWidth: 16 }, { length: 15, baseWidth: 16, endWidth: 15 }] },
	middle: { root: { x: -5.5, y: -95 }, restAngle: 0, segments: [{ length: 48, baseWidth: 18.5, endWidth: 17.5 }, { length: 29, baseWidth: 17.5, endWidth: 16.5 }, { length: 15.5, baseWidth: 16.5, endWidth: 15.5 }] },
	ring: { root: { x: 13, y: -92 }, restAngle: 4, segments: [{ length: 45, baseWidth: 17, endWidth: 16 }, { length: 28, baseWidth: 16, endWidth: 15 }, { length: 15, baseWidth: 15, endWidth: 14 }] },
	pinky: { root: { x: 29, y: -84 }, restAngle: 10, segments: [{ length: 35, baseWidth: 15, endWidth: 14 }, { length: 20, baseWidth: 14, endWidth: 13 }, { length: 13.5, baseWidth: 13, endWidth: 12 }] },
};

// The back of the hand, from the forearm up the thumb side, through the webs between the fingers and down the little finger side.
// The side edges end on the outer sides of the index and little fingers, so their outlines continue the palm's edge.
// Draw the palm once with its outline under the fingers, then once more filled without outline over them: the second pass
// hides the round finger bases, so each finger's outline ends at the palm edge or at the web next to it.
export const PALM_OUTLINE = [
	'M -30 40 Q -28 18 -27 0',
	// The last control point before and the first after the knuckles lie along the outer fingers, so the edges have no kink.
	'C -30 -30 -33.2 -77 -34.3 -92',
	'L -15.5 -99 L 3.5 -100 L 21.5 -94 L 37 -86',
	'C 35.6 -78 36 -36 28 0',
	'Q 29 18 31 40 Z',
].join(' ');

const rounded = (value: number) => Number(value.toFixed(2));

// How far a fingertip pad reaches past the last joint, as a share of its width; a pad is a little longer than round.
const PAD_LENGTH = .58;

/**
 * Outline of a segment in its local frame: the joint at the origin, the segment along negative y.
 * Both ends are round, so the segments of a finger overlap at their joints; the sides are slightly full.
 * The last segment of a digit ends in the longer fingertip pad.
 */
export function segmentOutline(segment: Segment, last: boolean): string {
	const base = segment.baseWidth / 2, end = segment.endWidth / 2, length = segment.length;
	const fullness = (base + end) * .06;
	const endReach = last ? segment.endWidth * PAD_LENGTH : end;
	return `M ${rounded(-base)} 0 Q ${rounded(-base - fullness)} ${rounded(-length / 2)} ${rounded(-end)} ${rounded(-length)}`
		+ ` A ${rounded(end)} ${rounded(endReach)} 0 0 1 ${rounded(end)} ${rounded(-length)}`
		+ ` Q ${rounded(base + fullness)} ${rounded(-length / 2)} ${rounded(base)} 0`
		+ ` A ${rounded(base)} ${rounded(base)} 0 0 1 ${rounded(-base)} 0 Z`;
}

/** The nail on a last segment, in the same local frame: from a curved cuticle to a rounded free edge just short of the pad's end. */
export function nailOutline(segment: Segment): string {
	const half = segment.endWidth * .36, length = segment.length;
	const cuticle = -length * .15, sides = -length - segment.endWidth * PAD_LENGTH * .6 + half * 1.05;
	return `M ${rounded(-half)} ${rounded(cuticle)} L ${rounded(-half)} ${rounded(sides)} A ${rounded(half)} ${rounded(half * 1.05)} 0 0 1 ${rounded(half)} ${rounded(sides)}`
		+ ` L ${rounded(half)} ${rounded(cuticle)} Q 0 ${rounded(cuticle - half * .5)} ${rounded(-half)} ${rounded(cuticle)} Z`;
}

/** A skin fold across a finger's joint on the back of the hand, at the base of the segment after that joint. */
export function creaseOutline(segment: Segment): string {
	const half = segment.baseWidth * .3;
	return `M ${rounded(-half)} ${rounded(half * .2)} Q 0 ${rounded(-half * .25)} ${rounded(half)} ${rounded(half * .2)}`;
}

/** How one segment sits: its turn at its joint relative to the previous segment, and how much of its length shows from above. */
export interface SegmentPose { angle: number; foreshortening: number }
export type HandPose = Partial<Record<Digit, SegmentPose[]>>;

export interface PlacedSegment {
	digit: Digit;
	index: number;
	/** SVG transform from the segment's local frame into hand coordinates. */
	transform: string;
	joint: Point;
	/** Hand coordinates of the next joint, or of the last joint for a fingertip. */
	end: Point;
}

const radians = (degrees: number) => degrees * Math.PI / 180;

/**
 * Places every segment of a right hand: each segment starts where the previous one ends and turns by its pose angle.
 * A curled finger seen from above looks shorter, so `foreshortening` (1 is flat) scales a segment along its length.
 */
export function placeSegments(pose: HandPose = {}): PlacedSegment[] {
	return DIGITS.flatMap(digit => {
		const art = HAND[digit];
		let joint = art.root, angle = art.restAngle;
		return art.segments.map((segment, index) => {
			const segmentPose = pose[digit]?.[index] ?? { angle: 0, foreshortening: 1 };
			angle += segmentPose.angle;
			const shown = segment.length * segmentPose.foreshortening;
			const end = { x: joint.x + shown * Math.sin(radians(angle)), y: joint.y - shown * Math.cos(radians(angle)) };
			const placed = { digit, index, joint, end, transform: `translate(${rounded(joint.x)} ${rounded(joint.y)}) rotate(${rounded(angle)}) scale(1 ${rounded(segmentPose.foreshortening)})` };
			joint = end;
			return placed;
		});
	});
}

// Where the web of skin between the thumb and the index finger meets the palm's edge, below the index knuckle.
// It stays a little inside the palm's edge, so the palm covers the web's corner there.
const WEB_ANCHOR: Point = { x: -30.5, y: -80 };

/**
 * The web between the thumb and the index finger, in hand coordinates, so the thumb grows out of the hand instead of
 * standing apart from it. It follows the placed thumb; draw it under the thumb and the palm, which cover all but its free edge.
 */
export function thumbWebOutline(placed: PlacedSegment[]): string {
	const thumb = placed.find(part => part.digit === 'thumb' && part.index === 1)!;
	const root = HAND.thumb.root;
	// The free edge sags toward the wrist, between the thumb's middle joint and the palm.
	const sag = { x: (thumb.joint.x + WEB_ANCHOR.x) / 2 * .8 + root.x * .2, y: (thumb.joint.y + WEB_ANCHOR.y) / 2 * .8 + root.y * .2 };
	return `M ${rounded(WEB_ANCHOR.x)} ${rounded(WEB_ANCHOR.y)} Q ${rounded(sag.x)} ${rounded(sag.y)} ${rounded(thumb.joint.x)} ${rounded(thumb.joint.y)} L ${rounded(root.x)} ${rounded(root.y)} Z`;
}
