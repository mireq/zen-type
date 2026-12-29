// Accent setting (E4.6): accented letters accept their base letter as an alternative, so the book text stays unchanged.
import type { Alternatives } from './engine.ts';
// Lowercase accented letters on each language's standard keyboard; uppercase forms are added below. The Python lint reads it too.
import keyboardLetters from './keyboard-letters.json' with { type: 'json' };

export type AccentMode = 'require' | 'ignore-foreign' | 'ignore';

export const KEYBOARD_ACCENTS: Record<string, string> = keyboardLetters;

// Latin, Greek, Cyrillic and Latin/Greek extended blocks hold the letters that decompose into a base letter and marks.
const ACCENT_RANGES: [number, number][] = [[0x00c0, 0x024f], [0x0370, 0x04ff], [0x1e00, 0x1fff]];
// Stroke letters do not decompose, but readers see them as accented.
// The Python lint keeps a copy of these letters.
const STROKE_LETTERS: Record<string, string> = { ø: 'o', Ø: 'O', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', ħ: 'h', Ħ: 'H', ı: 'i', ŧ: 't', Ŧ: 'T', ŀ: 'l', Ŀ: 'L' };

let baseLetters: [string, string][] | undefined;

export function accentedLetters(): [string, string][] {
	if (baseLetters) return baseLetters;
	baseLetters = Object.entries(STROKE_LETTERS);
	for (const [first, last] of ACCENT_RANGES) {
		for (let code = first; code <= last; code++) {
			const letter = String.fromCharCode(code);
			const [base, ...marks] = letter.normalize('NFD');
			if (base !== letter && marks.length > 0 && /^\p{L}$/u.test(base!) && marks.every(mark => /^\p{M}$/u.test(mark))) {
				baseLetters.push([letter, base!]);
			}
		}
	}
	return baseLetters;
}

/** The typing map extended with base letters for accents the mode lets the user skip. */
export function withAccents(alternatives: Alternatives, mode: AccentMode, language: string): Alternatives {
	if (mode === 'require') return alternatives;
	const kept = mode === 'ignore' ? '' : KEYBOARD_ACCENTS[language] ?? '';
	const keptLetters = new Set([...kept, ...kept.toUpperCase()]);
	const result: Record<string, readonly string[]> = { ...alternatives };
	for (const [letter, base] of accentedLetters()) {
		if (!keptLetters.has(letter)) result[letter] = [...(alternatives[letter] ?? []), base];
	}
	return result;
}
