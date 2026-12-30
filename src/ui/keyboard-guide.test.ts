import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KEYBOARD_LANGUAGES, KEYBOARD_PLATFORMS } from './keyboard.ts';
import { guideLayout, keyStrokes, type GuideKey } from './keyboard-guide.ts';

const keyName = (key: GuideKey) => key.modifier ?? key.cap!.base;
const strokes = (language: string, char: string) => keyStrokes(guideLayout(language, 'windows'), char).map(chord => chord.map(keyName));

test('every guide row fills the board width without gaps or overlaps', () => {
	for (const language of KEYBOARD_LANGUAGES) for (const platform of KEYBOARD_PLATFORMS) {
		const layout = guideLayout(language, platform);
		const touch = platform === 'android' || platform === 'ios';
		for (let y = 0; y < layout.height; y++) {
			const row = layout.keys.filter(key => key.y === y).sort((first, second) => first.x - second.x);
			row.slice(1).forEach((key, index) => assert.ok(key.x >= row[index]!.x + row[index]!.width - 1e-9, `${language} ${platform} row ${y} overlaps`));
			if (!touch) {
				assert.equal(row[0]!.x, 0, `${language} ${platform} row ${y} start`);
				assert.ok(Math.abs(row.at(-1)!.x + row.at(-1)!.width - layout.width) < 1e-9, `${language} ${platform} row ${y} end`);
			}
		}
	}
});

test('chars take Shift from the other hand, AltGr, or a dead key and then the letter', () => {
	assert.deepEqual(strokes('en', 'a'), [['a']]);
	assert.deepEqual(strokes('en', 'A'), [['shift-right', 'a']]);
	assert.deepEqual(strokes('en', 'P'), [['shift-left', 'p']]);
	assert.deepEqual(strokes('en', '\n'), [['\n']]);
	assert.deepEqual(strokes('de', '@'), [['altgr', 'q']]);
	assert.deepEqual(strokes('de', 'é'), [['´'], ['e']]);
	assert.deepEqual(strokes('de', 'É'), [['´'], ['shift-right', 'e']]);
	assert.deepEqual(strokes('de', 'à'), [['shift-left', '´'], ['a']]);
	assert.deepEqual(strokes('de', '^'), [['^'], [' ']]);
	assert.deepEqual(strokes('cs', 'ď'), [['shift-left', '´'], ['d']]);
	assert.deepEqual(strokes('sk', 'ô'), [['ô']]);
	assert.deepEqual(strokes('pl', 'ą'), [['altgr', 'a']]);
	assert.deepEqual(strokes('pl', 'Ż'), [['shift-right', 'altgr', 'z']]);
	assert.deepEqual(strokes('fr', 'ê'), [['^'], ['e']]);
});

test('chars without keys fall back to their stand-ins, then to the letter without its accent', () => {
	assert.deepEqual(strokes('de', '„'), [['shift-right', '2']]);
	assert.deepEqual(strokes('en', '…'), [['.'], ['.'], ['.']]);
	assert.deepEqual(strokes('en', 'é'), [['e']]);
	assert.deepEqual(strokes('en', '☃'), []);
	assert.deepEqual(keyStrokes(guideLayout('de', 'android'), '\n'), []);
	assert.deepEqual(keyStrokes(guideLayout('de', 'android'), 'Q').map(chord => chord.map(keyName)), [['shift-left', 'q']]);
});
