// Input matrix fixtures (U9.1, U9.3, U9.4): the DOM event sequences that a keyboard layout and a browser send for a text.
// Pure data, so the unit test replays them into the adapter and the browser check dispatches them into the sink.
// shortcut: sequences follow the browsers' documented event order, not live recordings; replace one when a real recording disagrees.

export type InputEventFields =
	| { type: 'keydown'; code: string; key: string; shiftKey: boolean; altKey: boolean; ctrlKey: boolean; altGraph: boolean; capsLock: boolean; isComposing: boolean }
	| { type: 'beforeinput'; inputType: string; data: string | null; isComposing: boolean }
	| { type: 'compositionstart' }
	| { type: 'compositionend'; data: string };

/** How a browser reports a dead key followed by a letter. */
export type DeadKeyStyle =
	// Chromium on Linux and ChromeOS, Firefox on Linux and macOS: the accent and the letter compose.
	| 'composition'
	// Chromium and Firefox on Windows: the dead key types nothing, the letter key types the accented letter.
	| 'windows'
	// Safari: composition, and the commit replaces the composed text before compositionend.
	| 'webkit';

export interface Stroke {
	code: string;
	shift?: boolean;
	altGraph?: boolean;
}

export interface ExpectedChar {
	char: string;
	code: string;
	composed: boolean;
}

export interface InputSequence {
	events: InputEventFields[];
	expected: ExpectedChar[];
}

const US_PUNCTUATION: Record<string, Stroke> = {
	' ': { code: 'Space' }, ',': { code: 'Comma' }, '.': { code: 'Period' }, ';': { code: 'Semicolon' }, ':': { code: 'Semicolon', shift: true },
	'\'': { code: 'Quote' }, '"': { code: 'Quote', shift: true }, '-': { code: 'Minus' }, '?': { code: 'Slash', shift: true },
	'!': { code: 'Digit1', shift: true }, '@': { code: 'Digit2', shift: true }, '(': { code: 'Digit9', shift: true }, ')': { code: 'Digit0', shift: true },
};

function usLayout(): Record<string, Stroke> {
	const layout: Record<string, Stroke> = { ...US_PUNCTUATION };
	for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
		layout[letter] = { code: `Key${letter.toUpperCase()}` };
		layout[letter.toUpperCase()] = { code: `Key${letter.toUpperCase()}`, shift: true };
	}
	for (let digit = 0; digit < 10; digit++) layout[String(digit)] = { code: `Digit${digit}` };
	return layout;
}

/** Letters that sit on another key than on US QWERTY, with the shifted form derived. */
function withLetters(base: Record<string, Stroke>, letters: Record<string, string>, extra: Record<string, Stroke>): Record<string, Stroke> {
	const layout = { ...base };
	for (const [letter, code] of Object.entries(letters)) {
		layout[letter] = { code };
		layout[letter.toUpperCase()] = { code, shift: true };
	}
	return { ...layout, ...extra };
}

const US = usLayout();

export const LAYOUTS: Readonly<Record<string, Readonly<Record<string, Stroke>>>> = {
	qwerty: US,
	qwertz: withLetters(US, { y: 'KeyZ', z: 'KeyY' }, {
		'-': { code: 'Slash' }, '?': { code: 'Minus', shift: true }, ':': { code: 'Period', shift: true }, ';': { code: 'Comma', shift: true },
		'"': { code: 'Digit2', shift: true }, '\'': { code: 'Backslash', shift: true }, '(': { code: 'Digit8', shift: true }, ')': { code: 'Digit9', shift: true },
		'@': { code: 'KeyQ', altGraph: true },
	}),
	azerty: withLetters(US, { a: 'KeyQ', q: 'KeyA', z: 'KeyW', w: 'KeyZ', m: 'Semicolon' }, {
		',': { code: 'KeyM' }, ';': { code: 'Comma' }, ':': { code: 'Period' }, '.': { code: 'Comma', shift: true }, '!': { code: 'Slash' }, '?': { code: 'KeyM', shift: true },
		'-': { code: 'Digit6' }, '\'': { code: 'Digit4' }, '"': { code: 'Digit3' }, '(': { code: 'Digit5' }, ')': { code: 'Minus' }, '@': { code: 'Digit0', altGraph: true },
		...Object.fromEntries([...'0123456789'].map(digit => [digit, { code: `Digit${digit}`, shift: true }])),
	}),
	dvorak: withLetters(US, {
		p: 'KeyR', y: 'KeyT', f: 'KeyY', g: 'KeyU', c: 'KeyI', r: 'KeyO', l: 'KeyP', a: 'KeyA', o: 'KeyS', e: 'KeyD', u: 'KeyF', i: 'KeyG', d: 'KeyH',
		h: 'KeyJ', t: 'KeyK', n: 'KeyL', s: 'Semicolon', q: 'KeyX', j: 'KeyC', k: 'KeyV', x: 'KeyB', b: 'KeyN', m: 'KeyM', w: 'Comma', v: 'Period', z: 'Slash',
	}, {
		'\'': { code: 'KeyQ' }, '"': { code: 'KeyQ', shift: true }, ',': { code: 'KeyW' }, '.': { code: 'KeyE' }, ';': { code: 'KeyZ' }, ':': { code: 'KeyZ', shift: true },
		'-': { code: 'Quote' }, '?': { code: 'BracketLeft', shift: true },
	}),
};

/** Dead keys by combining mark, as on the Czech and Slovak QWERTZ layouts. */
const DEAD_KEYS: Record<string, { key: string; stroke: Stroke }> = {
	'́': { key: '´', stroke: { code: 'Equal' } },
	'̌': { key: 'ˇ', stroke: { code: 'Equal', shift: true } },
	'̊': { key: '°', stroke: { code: 'Backquote', shift: true } },
	'̈': { key: '¨', stroke: { code: 'Backslash', shift: true } },
	'̂': { key: '^', stroke: { code: 'Digit3', altGraph: true } },
	'̀': { key: '`', stroke: { code: 'Digit7', altGraph: true } },
};

export interface SequenceOptions {
	layout?: string;
	deadKeys?: DeadKeyStyle;
	capsLock?: boolean;
	/** Chars at these text offsets come as one IME composition of the given length. */
	ime?: { at: number; length: number };
}

/** The events a browser sends while the user types `text` correctly. Chars no key types come as on-screen keyboard input. */
export function inputSequence(text: string, options: SequenceOptions = {}): InputSequence {
	const layout = LAYOUTS[options.layout ?? 'qwerty']!;
	const deadKeys = options.deadKeys ?? 'composition';
	const capsLock = options.capsLock ?? false;
	const events: InputEventFields[] = [];
	const expected: ExpectedChar[] = [];
	const keyDown = (stroke: Stroke, key: string, isComposing = false) => {
		// Caps Lock flips the case of letters, so a capital letter needs no Shift.
		const letter = key.length === 1 && key.toLowerCase() !== key.toUpperCase();
		const shiftKey = Boolean(stroke.shift) !== (capsLock && letter);
		const altGraph = Boolean(stroke.altGraph);
		// Windows reports AltGr as Ctrl+Alt; Linux and macOS report it alone.
		const windowsAltGraph = altGraph && deadKeys === 'windows';
		events.push({ type: 'keydown', code: stroke.code, key, shiftKey, altKey: windowsAltGraph, ctrlKey: windowsAltGraph, altGraph, capsLock, isComposing });
	};
	const insert = (inputType: string, data: string | null, isComposing = false) => events.push({ type: 'beforeinput', inputType, data, isComposing });
	for (let index = 0; index < text.length; index++) {
		const char = text[index]!;
		if (options.ime && index === options.ime.at) {
			const committed = text.slice(index, index + options.ime.length);
			// The IME takes key presses as `Process` and shows the reading while composing.
			for (let typed = 1; typed <= committed.length; typed++) {
				keyDown(layout[committed[typed - 1]!.toLowerCase()] ?? { code: '' }, 'Process', typed > 1);
				if (typed === 1) events.push({ type: 'compositionstart' });
				insert('insertCompositionText', committed.slice(0, typed), true);
			}
			events.push({ type: 'compositionend', data: committed });
			const lastCode = layout[committed.at(-1)!.toLowerCase()]?.code ?? '';
			expected.push(...[...committed].map((committedChar, offset) => ({ char: committedChar, code: offset ? '' : lastCode, composed: true })));
			index += committed.length - 1;
			continue;
		}
		if (char === '\n') {
			keyDown({ code: 'Enter' }, 'Enter');
			insert('insertParagraph', null);
			expected.push({ char, code: 'Enter', composed: false });
			continue;
		}
		const stroke = layout[char];
		if (stroke) {
			keyDown(stroke, char);
			insert('insertText', char);
			expected.push({ char, code: stroke.code, composed: false });
			continue;
		}
		const [base, mark] = char.normalize('NFD');
		const dead = mark && DEAD_KEYS[mark];
		const baseStroke = base && layout[base];
		if (dead && baseStroke && char.normalize('NFD').length === 2) {
			keyDown(dead.stroke, 'Dead');
			if (deadKeys === 'windows') {
				keyDown(baseStroke, char);
				insert('insertText', char);
				expected.push({ char, code: baseStroke.code, composed: false });
				continue;
			}
			events.push({ type: 'compositionstart' });
			insert('insertCompositionText', dead.key, true);
			keyDown(baseStroke, char, true);
			if (deadKeys === 'webkit') {
				insert('deleteCompositionText', null, true);
				insert('insertFromComposition', char, true);
			}
			else insert('insertCompositionText', char, true);
			events.push({ type: 'compositionend', data: char });
			expected.push({ char, code: baseStroke.code, composed: true });
			continue;
		}
		insert('insertText', char);
		expected.push({ char, code: '', composed: false });
	}
	return { events, expected };
}
