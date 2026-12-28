import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectPlatform, KEYBOARD_LANGUAGES, KEYBOARD_PLATFORMS, keyboardRows } from './keyboard.ts';

test('every layout types all 26 letters in both cases, once each, and desktop rows have full key counts', () => {
	for (const language of KEYBOARD_LANGUAGES) for (const platform of KEYBOARD_PLATFORMS) {
		const rows = keyboardRows(language, platform);
		const name = `${language} ${platform}`;
		for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
			assert.equal(rows.flat().filter(cap => cap.base === letter && cap.shift === letter.toUpperCase()).length, 1, `${name} ${letter}`);
		}
		assert.deepEqual(rows.at(-1), [{ base: ' ', shift: ' ' }], name);
		if (platform === 'windows' || platform === 'linux' || platform === 'osx') {
			assert.deepEqual(rows.slice(0, 2).map(row => row.length), [13, 13], name);
			assert.equal(rows[2]!.at(-1)!.base, '\n', name);
		}
	}
});

test('platform detection checks touch systems before the desktop ones they mimic', () => {
	assert.equal(detectPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5), 'android');
	assert.equal(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 5), 'ios');
	assert.equal(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 0), 'osx');
	assert.equal(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0), 'windows');
	assert.equal(detectPlatform('Mozilla/5.0 (X11; Linux x86_64)', 0), 'linux');
});
