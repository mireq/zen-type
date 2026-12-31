// On-screen keyboard while typing (U20.3): the full key block with modifiers, the keys each book char needs, and two hands whose fingers reach for them.
import typingMap from '../engine/typing-map.json' with { type: 'json' };
import { creaseOutline, DIGITS, HAND, nailOutline, PALM_OUTLINE, placeSegments, segmentOutline, thumbWebOutline, type Digit } from './hand-art.ts';
import { placementTransform, rigHand } from './hand-rig.ts';
import { isTouchPlatform, keyboardRows, type Finger, type KeyboardPlatform, type KeyCap } from './keyboard.ts';

const standIns: Record<string, string[]> = typingMap;

export type Modifier = 'backspace' | 'tab' | 'caps' | 'shift-left' | 'shift-right' | 'ctrl-left' | 'meta-left' | 'alt-left' | 'altgr' | 'meta-right' | 'menu' | 'ctrl-right';

/** A key in keyboard units, where a letter key is 1 by 1. A char key has a cap, a modifier key a name. */
export interface GuideKey {
	x: number;
	y: number;
	width: number;
	finger: Finger;
	cap?: KeyCap;
	modifier?: Modifier;
}

export interface GuideLayout {
	language: string;
	platform: KeyboardPlatform;
	keys: GuideKey[];
	width: number;
	height: number;
}

/** Keys held down together. A char takes one chord, or several in a row for a dead key or a stand-in of several chars. */
export type Chord = GuideKey[];

interface Point {
	x: number;
	y: number;
}

const DESKTOP_WIDTH = 15;
const TOUCH_WIDTH = 11;
// Right Shift is as wide on ANSI and ISO boards; the left Shift takes what the row leaves.
const RIGHT_SHIFT_WIDTH = 2.75;
const BOTTOM_ROW: [Modifier | 'space', number, Finger][] = [
	['ctrl-left', 1.25, 'left-pinky'], ['meta-left', 1.25, 'left-thumb'], ['alt-left', 1.25, 'left-thumb'], ['space', 6.25, 'right-thumb'],
	['altgr', 1.25, 'right-thumb'], ['meta-right', 1.25, 'right-thumb'], ['menu', 1.25, 'right-pinky'], ['ctrl-right', 1.25, 'right-pinky'],
];

/** Every key of a layout with its position and finger: desktop boards get the modifier keys, touch boards Shift and Backspace. */
export function guideLayout(language: string, platform: KeyboardPlatform): GuideLayout {
	const rows = keyboardRows(language, platform);
	const keys: GuideKey[] = [];
	const add = (x: number, y: number, width: number, finger: Finger, cap?: KeyCap, modifier?: Modifier) => {
		keys.push({ x, y, width, finger, ...(cap && { cap }), ...(modifier && { modifier }) });
	};
	const space = rows.at(-1)![0]!;
	if (isTouchPlatform(platform)) {
		const letterRows = rows.slice(0, -1);
		letterRows.forEach((row, y) => row.forEach((cap, column) => add((TOUCH_WIDTH - row.length) / 2 + column, y, 1, cap.finger, cap)));
		const bottom = letterRows.length - 1;
		add(0, bottom, 1.5, 'left-thumb', undefined, 'shift-left');
		add(TOUCH_WIDTH - 1.5, bottom, 1.5, 'right-thumb', undefined, 'backspace');
		add((TOUCH_WIDTH - 5) / 2, letterRows.length, 5, space.finger, space);
		return { language, platform, keys, width: TOUCH_WIDTH, height: letterRows.length + 1 };
	}
	const [numberRow, topRow, homeRow, bottomRow] = rows as [KeyCap[], KeyCap[], KeyCap[], KeyCap[]];
	numberRow.forEach((cap, column) => add(column, 0, 1, cap.finger, cap));
	add(numberRow.length, 0, DESKTOP_WIDTH - numberRow.length, 'right-pinky', undefined, 'backspace');
	// The last key of the top row (\ or its ISO neighbour) and of the home row (Enter) fill their row.
	add(0, 1, 1.5, 'left-pinky', undefined, 'tab');
	topRow.forEach((cap, column) => add(1.5 + column, 1, column === topRow.length - 1 ? DESKTOP_WIDTH - 1.5 - column : 1, cap.finger, cap));
	add(0, 2, 1.75, 'left-pinky', undefined, 'caps');
	homeRow.forEach((cap, column) => add(1.75 + column, 2, column === homeRow.length - 1 ? DESKTOP_WIDTH - 1.75 - column : 1, cap.finger, cap));
	const leftShift = DESKTOP_WIDTH - RIGHT_SHIFT_WIDTH - bottomRow.length;
	add(0, 3, leftShift, 'left-pinky', undefined, 'shift-left');
	bottomRow.forEach((cap, column) => add(leftShift + column, 3, 1, cap.finger, cap));
	add(leftShift + bottomRow.length, 3, RIGHT_SHIFT_WIDTH, 'right-pinky', undefined, 'shift-right');
	let x = 0;
	for (const [name, width, finger] of BOTTOM_ROW) {
		if (name === 'space') add(x, 4, width, space.finger, space);
		else add(x, 4, width, finger, undefined, name);
		x += width;
	}
	return { language, platform, keys, width: DESKTOP_WIDTH, height: 5 };
}

// Spacing forms of the combining marks that dead keys add.
const DEAD_MARKS: Record<string, string> = {
	'́': '´', '̀': '`', '̂': '^', '̈': '¨', '̌': 'ˇ', '̃': '~',
	'̊': '°', '̨': '˛', '̇': '˙', '̋': '˝', '̆': '˘', '̧': '¸',
};

const modifierKey = (layout: GuideLayout, name: Modifier) => layout.keys.find(key => key.modifier === name);

// Touch typists press Shift with the other hand than the key.
function shiftFor(layout: GuideLayout, key: GuideKey): GuideKey | undefined {
	return modifierKey(layout, isTouchPlatform(layout.platform) || key.finger.startsWith('right') ? 'shift-left' : 'shift-right');
}

const LEVELS = ['base', 'shift', 'altgr', 'altgrShift'] as const;

/** The chord that types `char` directly, or with `dead` the dead key that carries it. A char on several keys takes the one with the fewest modifiers. */
function chordFor(layout: GuideLayout, char: string, dead: boolean): Chord | undefined {
	const altgr = modifierKey(layout, 'altgr');
	for (const level of LEVELS) {
		for (const key of layout.keys) {
			const cap = key.cap;
			if (!cap || cap[level] !== char || Boolean(cap.dead?.includes(char)) !== dead) continue;
			const modifiers = [...(level === 'shift' || level === 'altgrShift' ? [shiftFor(layout, key)] : []), ...(level === 'altgr' || level === 'altgrShift' ? [altgr] : [])];
			if (modifiers.every(Boolean)) return [...modifiers as GuideKey[], key];
		}
	}
	return undefined;
}

/**
 * Chords that type a book char, in order: the char's own keys, else a dead key and its letter,
 * else the ASCII stand-in the engine accepts, else the letter without its accent. Empty when the layout has no way.
 */
export function keyStrokes(layout: GuideLayout, char: string): Chord[] {
	const exact = chordFor(layout, char, false);
	if (exact) return [exact];
	// A dead key types its own mark when Space follows.
	const deadMark = chordFor(layout, char, true);
	const space = layout.keys.find(key => key.cap?.base === ' ')!;
	if (deadMark) return [deadMark, [space]];
	const [letter, ...marks] = char.normalize('NFD');
	const mark = marks.length === 1 ? DEAD_MARKS[marks[0]!] : undefined;
	const deadKey = mark === undefined ? undefined : chordFor(layout, mark, true);
	const letterKeys = deadKey && chordFor(layout, letter!, false);
	if (deadKey && letterKeys) return [deadKey, letterKeys];
	const standIn = standIns[char]?.[0];
	const standInChords = standIn ? Array.from(standIn, standInChar => keyStrokes(layout, standInChar)) : [];
	if (standInChords.length && standInChords.every(chords => chords.length)) return standInChords.flat();
	return letter !== char ? keyStrokes(layout, letter!) : [];
}

const center = (key: GuideKey): Point => ({ x: key.x + key.width / 2, y: key.y + .5 });
const fingerKind = (finger: Finger) => finger.split('-')[1] as 'pinky' | 'ring' | 'middle' | 'index' | 'thumb';
const HAND_FINGERS = ['pinky', 'ring', 'middle', 'index'] as const;
// The palms run past the bottom edge, so the hands enter the picture from the wrists.
const DESKTOP_HEIGHT = 6.4;
const THUMB_SPREAD = .75;
// A reaching hand leans a little toward the key, mostly sideways, and more for far keys. The rig turns the wrist and moves
// the hand further only when the finger cannot reach, so this share stays small.
function handFollow(reach: Point): Point {
	const share = Math.min(.3, .08 * Math.hypot(reach.x, reach.y));
	return { x: reach.x * share, y: reach.y * share * .5 };
}

interface HandDrawing {
	side: 'left' | 'right';
	/** The hand's group, moved and turned by the rig. */
	placement: SVGGElement;
	thumbWeb: SVGPathElement;
	/** Per digit its group, and per segment the elements that share the segment's transform. */
	digits: Map<Digit, { group: SVGGElement; segments: SVGElement[][] }>;
	/** Rest keys in the rig's right-hand view of the keyboard, mirrored for the left hand. */
	homes: Record<Digit, Point>;
}

/** Fingertips at rest: the home row keys, and both thumbs on Space. */
function homePositions(layout: GuideLayout): Map<Finger, Point> {
	const homeRow = layout.keys.filter(key => key.y === 2 && key.cap);
	const homes = new Map<Finger, Point>();
	HAND_FINGERS.forEach((kind, index) => {
		homes.set(`left-${kind}`, center(homeRow[index]!));
		homes.set(`right-${kind}`, center(homeRow[9 - index]!));
	});
	const space = center(layout.keys.find(key => key.cap?.base === ' ')!);
	// Thumbs rest on the near half of Space, closer to the palm.
	homes.set('left-thumb', { x: space.x - THUMB_SPREAD, y: space.y + .2 });
	homes.set('right-thumb', { x: space.x + THUMB_SPREAD, y: space.y + .2 });
	return homes;
}

const MODIFIER_LABELS: Record<Modifier, string> = {
	backspace: '⌫', tab: '⇥', caps: '⇪', 'shift-left': '⇧', 'shift-right': '⇧', 'ctrl-left': 'Ctrl', 'meta-left': '', 'alt-left': 'Alt',
	altgr: 'AltGr', 'meta-right': '', menu: '', 'ctrl-right': 'Ctrl',
};
// Mac boards print Control, Option and Command left of Space, and Command and Option right of it.
const MAC_LABELS: Partial<Record<Modifier, string>> = { 'ctrl-left': '⌃', 'meta-left': '⌥', 'alt-left': '⌘', altgr: '⌘', 'meta-right': '⌥', 'ctrl-right': '' };

function modifierLabel(layout: GuideLayout, modifier: Modifier): string {
	if (layout.platform === 'osx' && modifier in MAC_LABELS) return MAC_LABELS[modifier]!;
	// German boards print Strg on Ctrl; without AltGr chars the right Alt is a plain Alt.
	if (layout.language === 'de' && modifier.startsWith('ctrl')) return 'Strg';
	if (modifier === 'altgr' && !layout.keys.some(key => key.cap?.altgr)) return 'Alt';
	return MODIFIER_LABELS[modifier];
}

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

function svgElement<Name extends keyof SVGElementTagNameMap>(name: Name, attributes: Record<string, string | number>, parent: Element): SVGElementTagNameMap[Name] {
	const element = document.createElementNS(SVG_NAMESPACE, name);
	for (const [attribute, value] of Object.entries(attributes)) element.setAttribute(attribute, String(value));
	parent.append(element);
	return element;
}

function svgText(parent: Element, text: string, x: number, y: number, size: number, anchor: 'start' | 'middle' | 'end', className = 'keyboard-guide__char'): void {
	svgElement('text', { class: className, x, y, 'font-size': size, 'text-anchor': anchor, 'dominant-baseline': 'central' }, parent).textContent = text;
}

/** Draws a guide layout into a container and moves the highlight and the fingers to the keys of the next char. */
export class KeyboardGuide {
	private layout: GuideLayout | undefined;
	// Each key's background and its labels; they sit below and above the hands.
	private keyParts = new Map<GuideKey, SVGElement[]>();
	private hands: HandDrawing[] = [];
	private homes = new Map<Finger, Point>();
	private badges: SVGGElement | undefined;
	private chords: Chord[] = [];
	private step = 0;
	private shown = '';
	private marked: SVGElement[] = [];

	private readonly container: HTMLElement;

	constructor(container: HTMLElement) {
		this.container = container;
	}

	/** Rebuilds the drawing when the layout changes. */
	setLayout(language: string, platform: KeyboardPlatform): void {
		if (this.layout?.language === language && this.layout.platform === platform) return;
		const layout = this.layout = guideLayout(language, platform);
		const touch = isTouchPlatform(platform);
		const height = touch ? layout.height : DESKTOP_HEIGHT;
		const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
		svg.setAttribute('viewBox', `0 0 ${layout.width} ${height}`);
		svg.setAttribute('class', 'keyboard-guide__drawing');
		const backgrounds = svgElement('g', {}, svg);
		const hands = svgElement('g', { class: 'keyboard-guide__hands' }, svg);
		const labels = svgElement('g', {}, svg);
		this.badges = svgElement('g', {}, svg);
		this.keyParts.clear();
		this.hands = [];
		for (const key of layout.keys) {
			const background = svgElement('rect', { class: `keyboard-guide__key keyboard-guide__key--${fingerKind(key.finger)}`, x: key.x + .04, y: key.y + .04, width: key.width - .08, height: .92, rx: .12 }, backgrounds);
			const label = svgElement('g', { class: 'keyboard-guide__label' }, labels);
			this.keyParts.set(key, [background, label]);
			const { x, y, width } = key;
			const cap = key.cap;
			if (!cap) {
				svgText(label, modifierLabel(layout, key.modifier!), x + width / 2, y + .5, .28, 'middle', 'keyboard-guide__modifier');
				continue;
			}
			if (cap.base === ' ') continue;
			if (cap.base === '\n') svgText(label, '↵', x + width / 2, y + .5, .4, 'middle');
			// A letter shows its capital like a printed keycap; other keys show the Shift char above the base char.
			else if (cap.shift !== cap.base && cap.shift === cap.base.toLocaleUpperCase(layout.language)) svgText(label, cap.shift, x + .5, y + .5, .42, 'middle');
			else {
				svgText(label, cap.shift, x + .24, y + .32, .3, 'start');
				svgText(label, cap.base, x + .24, y + .72, .3, 'start');
			}
			if (cap.altgr) svgText(label, cap.altgr, x + width - .16, y + .72, .24, 'end', 'keyboard-guide__altgr');
		}
		if (!touch) this.drawHands(hands);
		this.container.classList.toggle('keyboard-guide--touch', touch);
		this.container.replaceChildren(svg);
		this.marked = [];
		this.shown = '';
	}

	/** Shows the keys for `char` at book `position`. The same position keeps the dead-key step. */
	show(char: string | undefined, position: number): void {
		const shown = `${position} ${char ?? ''}`;
		if (!this.layout || shown === this.shown) return;
		this.shown = shown;
		this.step = 0;
		this.chords = char === undefined ? [] : keyStrokes(this.layout, char);
		this.paint();
	}

	/** A dead key went down, so the next chord of the char comes next. */
	advance(): void {
		if (this.step >= this.chords.length - 1) return;
		this.step++;
		this.paint();
	}

	private drawHands(parent: SVGGElement): void {
		this.homes = homePositions(this.layout!);
		this.hands = [];
		const width = this.layout!.width;
		for (const side of ['left', 'right'] as const) {
			// The artwork is a right hand; the left hand is the same drawing on a mirrored keyboard.
			const mirror = side === 'left' ? { transform: `translate(${width} 0) scale(-1 1)` } : {};
			const placement = svgElement('g', {}, svgElement('g', { class: 'keyboard-guide__hand', ...mirror }, parent));
			const thumbWeb = svgElement('path', { class: 'keyboard-guide__palm' }, placement);
			const digits: HandDrawing['digits'] = new Map();
			const drawDigit = (digit: Digit) => {
				const group = svgElement('g', { class: `keyboard-guide__digit keyboard-guide__digit--${digit}` }, placement);
				// Under the skin layer, the outline layer shows only around the digit, so its segments read as one shape.
				const outline = svgElement('g', { class: 'keyboard-guide__outline' }, group);
				const skin = svgElement('g', { class: 'keyboard-guide__skin' }, group);
				const segments = HAND[digit].segments.map((segment, index, all) => {
					const last = index === all.length - 1;
					const parts: SVGElement[] = [svgElement('path', { d: segmentOutline(segment, last) }, outline), svgElement('path', { d: segmentOutline(segment, last) }, skin)];
					if (index > 0) parts.push(svgElement('path', { class: 'keyboard-guide__crease', d: creaseOutline(segment) }, group));
					if (last) parts.push(svgElement('path', { class: `keyboard-guide__nail keyboard-guide__nail--${digit}`, d: nailOutline(segment) }, group));
					return parts;
				});
				digits.set(digit, { group, segments });
			};
			drawDigit('thumb');
			svgElement('path', { class: 'keyboard-guide__palm', d: PALM_OUTLINE }, placement);
			DIGITS.filter(digit => digit !== 'thumb').forEach(drawDigit);
			// The palm again without its outline hides the round finger bases, so the finger outlines run into the palm.
			svgElement('path', { class: 'keyboard-guide__palm-cover', d: PALM_OUTLINE }, placement);
			const homes = Object.fromEntries(DIGITS.map(digit => {
				const home = this.homes.get(`${side}-${digit}`)!;
				return [digit, side === 'left' ? { x: width - home.x, y: home.y } : home];
			})) as Record<Digit, Point>;
			const hand: HandDrawing = { side, placement, thumbWeb, digits, homes };
			this.hands.push(hand);
			this.placeHand(hand, {}, new Set());
		}
	}

	/** Moves a hand for the keys its digits press now; `active` digits are highlighted, `targets` are mirrored like the hand. */
	private placeHand(hand: HandDrawing, targets: Partial<Record<Digit, Point>>, active: Set<Digit>): void {
		const leader = DIGITS.find(digit => digit !== 'thumb' && targets[digit]);
		const follow = leader ? handFollow({ x: targets[leader]!.x - hand.homes[leader].x, y: targets[leader]!.y - hand.homes[leader].y }) : { x: 0, y: 0 };
		const { placement, pose } = rigHand(hand.homes, targets, follow);
		hand.placement.setAttribute('transform', placementTransform(placement));
		const placed = placeSegments(pose);
		for (const part of placed) for (const element of hand.digits.get(part.digit)!.segments[part.index]!) element.setAttribute('transform', part.transform);
		hand.thumbWeb.setAttribute('d', thumbWebOutline(placed));
		for (const [digit, { group }] of hand.digits) group.toggleAttribute('data-active', active.has(digit));
	}

	private paint(): void {
		for (const element of this.marked) element.removeAttribute('data-state');
		this.marked = [];
		this.badges!.replaceChildren();
		const reach = new Map<Finger, GuideKey>();
		// A key pressed in several steps (… as three dots) gets one badge with its count instead of stacked step numbers.
		const presses = new Map<GuideKey, number>();
		for (const chord of this.chords) presses.set(chord.at(-1)!, (presses.get(chord.at(-1)!) ?? 0) + 1);
		this.chords.forEach((chord, index) => {
			if (index < this.step) return;
			const state = index === this.step ? 'active' : 'later';
			for (const key of chord) {
				for (const part of this.keyParts.get(key)!) {
					// A key in both the current and a later chord stays marked as current.
					if (part.getAttribute('data-state') !== 'active') part.setAttribute('data-state', state);
					this.marked.push(part);
				}
				if (state === 'active') reach.set(key.finger, key);
			}
			const key = chord.at(-1)!;
			const count = presses.get(key)!;
			// One badge per key: the first of its steps draws it.
			if (this.chords.length > 1 && this.chords.findIndex(other => other.at(-1) === key) === index) {
				const badge = svgElement('g', { class: 'keyboard-guide__badge', 'data-state': state }, this.badges!);
				svgElement('circle', { cx: key.x + key.width - .2, cy: key.y + .2, r: count > 1 ? .23 : .19 }, badge);
				svgText(badge, count > 1 ? `×${count}` : String(index + 1), key.x + key.width - .2, key.y + .21, count > 1 ? .2 : .24, 'middle', 'keyboard-guide__badge-number');
			}
		});
		for (const hand of this.hands) {
			const targets: Partial<Record<Digit, Point>> = {};
			const active = new Set<Digit>();
			for (const [finger, key] of reach) {
				const [side, digit] = finger.split('-') as ['left' | 'right', Digit];
				if (side !== hand.side) continue;
				active.add(digit);
				// A thumb pressing Space stays where it rests on it.
				if (key.cap?.base === ' ') continue;
				const target = center(key);
				targets[digit] = side === 'left' ? { x: this.layout!.width - target.x, y: target.y } : target;
			}
			this.placeHand(hand, targets, active);
		}
	}
}
