import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SETTINGS } from '../settings/settings.ts';
import { KEYBOARD_ACCENTS, withAccents } from './accents.ts';
import { Engine, OP } from './engine.ts';
import typingMap from './typing-map.json' with { type: 'json' };

function verdicts(text: string, typed: string, alternatives: Parameters<typeof withAccents>[0]) {
	const engine = new Engine(text, { chapter: [0, text.length], alternatives });
	return Array.from(typed, (character, index) => engine.key(character, index).op);
}

test('require keeps the typing map unchanged', () => {
	assert.equal(withAccents(typingMap, 'require', 'cs'), typingMap);
});

test('ignore accepts base letters for every accent and keeps stand-ins', () => {
	const alternatives = withAccents(typingMap, 'ignore', 'cs');
	assert.deepEqual(verdicts('Čaj é ø ά', 'Caj e o α', alternatives).filter(op => op !== OP.MATCH), []);
	assert.deepEqual(alternatives['æ'], typingMap['æ']);
});

test('ignore-foreign requires the keyboard language accents only', () => {
	const alternatives = withAccents({}, 'ignore-foreign', 'cs');
	assert.deepEqual(verdicts('čéäÄ', 'ceaA', alternatives), [OP.SUB, OP.SUB, OP.MATCH, OP.MATCH]);
	assert.deepEqual(withAccents({}, 'ignore-foreign', 'en'), withAccents({}, 'ignore', 'en'));
});

test('every keyboard setting choice has a letter table', () => {
	assert.deepEqual(SETTINGS.keyboard.choices.filter(choice => choice !== 'app'), Object.keys(KEYBOARD_ACCENTS));
});
