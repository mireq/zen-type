// On-screen keyboard while typing (U20.3): the full key block with modifiers, the keys each book char needs, and two hands whose fingers reach for them.
import typingMap from '../engine/typing-map.json' with { type: 'json' };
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
// Finger widths at the knuckle and at the pad, and how far below its home key each knuckle sits, in key units.
// The middle finger is the longest, so its knuckle sits lowest; the pinky is short, so its knuckle sits highest.
const FINGER_SHAPES = {
	pinky: { base: .42, pad: .34, drop: 1.45 },
	ring: { base: .48, pad: .4, drop: 1.72 },
	middle: { base: .52, pad: .43, drop: 1.82 },
	index: { base: .52, pad: .43, drop: 1.7 },
	thumb: { base: .62, pad: .48, drop: 0 },
};
// The palms run past the bottom edge, so the hands enter the picture from the wrists.
const DESKTOP_HEIGHT = 6.4;
const THUMB_SPREAD = .75;
// A reaching hand slides part of the way toward the key, mostly sideways, and further for far keys; the finger stretches or curls for the rest, as a typist's hand does.
function handFollow(reach: Point): Point {
	const share = Math.min(.6, .12 + .12 * Math.hypot(reach.x, reach.y));
	return { x: reach.x * share, y: reach.y * share * .6 };
}

const moved = (point: Point, x: number, y: number): Point => ({ x: point.x + x, y: point.y + y });
const format = (point: Point) => `${point.x.toFixed(3)} ${point.y.toFixed(3)}`;

/** Outline of a finger from its knuckle to its pad, tapered and slightly fuller at the middle joint. Open at the knuckle, so the palm edge is the only line there. */
function fingerOutline(knuckle: Point, tip: Point, baseWidth: number, padWidth: number): { path: string; nail: { center: Point; angle: number }; crease: [Point, Point] } {
	const length = Math.max(Math.hypot(tip.x - knuckle.x, tip.y - knuckle.y), padWidth);
	const along = { x: (tip.x - knuckle.x) / length, y: (tip.y - knuckle.y) / length };
	const across = { x: -along.y, y: along.x };
	const at = (distance: number, side: number): Point => moved(knuckle,along.x * distance + across.x * side, along.y * distance + across.y * side);
	const padRadius = padWidth / 2;
	// The pad's round end reaches a little past the key center, so the fingertip covers it.
	const padCenter = length - padRadius * .35;
	const jointHalf = (baseWidth + padWidth) / 4 + .025;
	const path = [
		`M ${format(at(0, baseWidth / 2))}`,
		`Q ${format(at(length * .5, jointHalf + .03))} ${format(at(padCenter, padRadius))}`,
		`A ${padRadius} ${padRadius} 0 0 0 ${format(at(padCenter, -padRadius))}`,
		`Q ${format(at(length * .5, -jointHalf - .03))} ${format(at(0, -baseWidth / 2))}`,
	].join(' ');
	return {
		path,
		nail: { center: at(padCenter - padRadius * .1, 0), angle: Math.atan2(along.y, along.x) * 180 / Math.PI + 90 },
		crease: [at(length * .52, jointHalf * .55), at(length * .52, -jointHalf * .55)],
	};
}

interface FingerDrawing {
	knuckle: Point;
	shape: { base: number; pad: number };
	body: SVGPathElement;
	crease: SVGLineElement;
	nail: SVGEllipseElement;
}

function placeFinger(drawing: FingerDrawing, tip: Point): void {
	const { path, nail, crease } = fingerOutline(drawing.knuckle, tip, drawing.shape.base, drawing.shape.pad);
	drawing.body.setAttribute('d', path);
	const [creaseStart, creaseEnd] = crease;
	drawing.crease.setAttribute('x1', creaseStart.x.toFixed(3));
	drawing.crease.setAttribute('y1', creaseStart.y.toFixed(3));
	drawing.crease.setAttribute('x2', creaseEnd.x.toFixed(3));
	drawing.crease.setAttribute('y2', creaseEnd.y.toFixed(3));
	const nailWidth = drawing.shape.pad * .27;
	drawing.nail.setAttribute('rx', nailWidth.toFixed(3));
	drawing.nail.setAttribute('ry', (nailWidth * 1.25).toFixed(3));
	drawing.nail.setAttribute('transform', `translate(${format(nail.center)}) rotate(${nail.angle.toFixed(1)})`);
}

/**
 * Palm outline in hand coordinates: from the wrist up the outer edge, along the knuckles with webbing between the fingers,
 * then down the inner edge past the thumb's root. `inward` is 1 for the left hand, whose index finger is on the right.
 */
function palmOutline(knuckles: Point[], inward: number, bottom: number): string {
	const [pinky, , , index] = knuckles as [Point, Point, Point, Point];
	const half = (kind: number) => FINGER_SHAPES[HAND_FINGERS[kind]!].base / 2;
	const parts = [
		`M ${format({ x: pinky.x - inward * .5, y: bottom })}`,
		`C ${format({ x: pinky.x - inward * .62, y: pinky.y + 1.2 })} ${format({ x: pinky.x - inward * .42, y: pinky.y + .35 })} ${format(moved(pinky, -inward * half(0), .02))}`,
	];
	for (let kind = 0; kind < 3; kind++) {
		const from = moved(knuckles[kind]!, inward * half(kind), 0);
		const to = moved(knuckles[kind + 1]!, -inward * half(kind + 1), 0);
		// The web between two fingers dips below the knuckle line.
		parts.push(`L ${format(from)}`, `Q ${format({ x: (from.x + to.x) / 2, y: Math.max(from.y, to.y) + .14 })} ${format(to)}`);
	}
	const indexEdge = moved(index, inward * half(3), 0);
	parts.push(
		`L ${format(indexEdge)}`,
		`Q ${format(moved(indexEdge, inward * .1, .25))} ${format(moved(index, inward * .42, .7))}`,
		// The ball of the thumb bulges out before the palm narrows to the wrist.
		`C ${format(moved(index, inward * .78, 1.25))} ${format(moved(index, inward * .5, 1.9))} ${format({ x: index.x + inward * .12, y: bottom })}`,
		'Z',
	);
	return parts.join(' ');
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
	homes.set('left-thumb', { x: space.x - THUMB_SPREAD, y: space.y });
	homes.set('right-thumb', { x: space.x + THUMB_SPREAD, y: space.y });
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
	private hands: { group: SVGGElement; fingers: Map<Finger, FingerDrawing> }[] = [];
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
		for (const side of ['left', 'right'] as const) {
			const group = svgElement('g', { class: 'keyboard-guide__hand' }, parent);
			const inward = side === 'left' ? 1 : -1;
			const tip = (kind: typeof HAND_FINGERS[number]) => this.homes.get(`${side}-${kind}`)!;
			const handCenter = (tip('pinky').x + tip('index').x) / 2;
			const knuckles = HAND_FINGERS.map(kind => ({ x: tip(kind).x + (handCenter - tip(kind).x) * .12, y: tip(kind).y + FINGER_SHAPES[kind].drop }));
			const fingers = new Map<Finger, FingerDrawing>();
			const drawFinger = (finger: Finger, knuckle: Point) => {
				const kind = fingerKind(finger);
				const drawing: FingerDrawing = {
					knuckle,
					shape: FINGER_SHAPES[kind],
					body: svgElement('path', { class: 'keyboard-guide__finger' }, group),
					crease: svgElement('line', { class: 'keyboard-guide__crease' }, group),
					nail: svgElement('ellipse', { class: `keyboard-guide__nail keyboard-guide__nail--${kind}` }, group),
				};
				fingers.set(finger, drawing);
				placeFinger(drawing, this.homes.get(finger)!);
			};
			// The thumb goes first, so the palm covers its root.
			const index = knuckles[3]!;
			// Its root sits low inside the palm, so the thumb leaves the palm's inner edge on a slant toward Space.
			drawFinger(`${side}-thumb`, { x: index.x - inward * .05, y: index.y + 1.55 });
			svgElement('path', { class: 'keyboard-guide__palm', d: palmOutline(knuckles, inward, DESKTOP_HEIGHT + 1) }, group);
			HAND_FINGERS.forEach((kind, position) => drawFinger(`${side}-${kind}`, knuckles[position]!));
			this.hands.push({ group, fingers });
		}
	}

	private paint(): void {
		for (const element of this.marked) element.removeAttribute('data-state');
		this.marked = [];
		this.badges!.replaceChildren();
		const reach = new Map<Finger, Point>();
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
				if (state === 'active') reach.set(key.finger, center(key));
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
		for (const { group, fingers } of this.hands) {
			// The hand follows its reaching finger part of the way; thumbs reach without moving the hand.
			const leader = [...fingers.keys()].find(finger => reach.has(finger) && fingerKind(finger) !== 'thumb');
			const handShift = leader ? handFollow(moved(reach.get(leader)!, -this.homes.get(leader)!.x, -this.homes.get(leader)!.y)) : { x: 0, y: 0 };
			group.setAttribute('transform', `translate(${handShift.x.toFixed(3)} ${handShift.y.toFixed(3)})`);
			for (const [finger, drawing] of fingers) {
				const target = reach.get(finger);
				placeFinger(drawing, target ? moved(target, -handShift.x, -handShift.y) : this.homes.get(finger)!);
				drawing.body.toggleAttribute('data-active', Boolean(target));
				drawing.nail.toggleAttribute('data-active', Boolean(target));
			}
		}
	}
}
