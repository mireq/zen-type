import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectPlatform, KEYBOARD_LANGUAGES, KEYBOARD_PLATFORMS, keyboardRows, type KeyboardPlatform } from './keyboard.ts';

test('every layout types all 26 letters in both cases, once each, and desktop rows have full key counts', () => {
	for (const language of KEYBOARD_LANGUAGES) for (const platform of KEYBOARD_PLATFORMS) {
		const rows = keyboardRows(language, platform);
		const name = `${language} ${platform}`;
		for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
			assert.equal(rows.flat().filter(cap => cap.base === letter && cap.shift === letter.toUpperCase()).length, 1, `${name} ${letter}`);
		}
		assert.deepEqual(rows.at(-1), [{ base: ' ', shift: ' ', finger: 'right-thumb' }], name);
		if (platform === 'windows' || platform === 'linux' || platform === 'osx') {
			assert.deepEqual(rows.slice(0, 2).map(row => row.length), [13, 13], name);
			assert.equal(rows[2]!.at(-1)!.base, '\n', name);
		}
	}
});

test('fingers follow the physical columns on desktop and the typing hand on touch keyboards', () => {
	const fingerOf = (language: string, platform: KeyboardPlatform, char: string) => keyboardRows(language, platform).flat().find(cap => cap.base === char)?.finger;
	for (const language of KEYBOARD_LANGUAGES) for (const platform of KEYBOARD_PLATFORMS) {
		const touch = platform === 'android' || platform === 'ios';
		for (const [letter, finger] of Object.entries(touch ? { g: 'left-thumb', h: 'right-thumb', n: 'right-thumb' } : { s: 'left-ring', f: 'left-index', g: 'left-index', h: 'right-index', j: 'right-index', k: 'right-middle', b: 'left-index', n: 'right-index', '\n': 'right-pinky' })) {
			assert.equal(fingerOf(language, platform, letter), finger, `${language} ${platform} ${letter}`);
		}
		assert.equal(fingerOf(language, platform, ' '), 'right-thumb');
	}
	assert.deepEqual(['`', '1', '2', '5', '6', '0', '=', 'z', '/'].map(char => fingerOf('en', 'windows', char)), ['left-pinky', 'left-pinky', 'left-ring', 'left-index', 'right-index', 'right-pinky', 'right-pinky', 'left-pinky', 'right-pinky']);
	assert.deepEqual(['<', 'y', 'x', '-'].map(char => fingerOf('de', 'linux', char)), ['left-pinky', 'left-pinky', 'left-ring', 'right-pinky']);
	assert.deepEqual(['q', 'a', 'w', 'm'].map(char => fingerOf('fr', 'osx', char)), ['left-pinky', 'left-pinky', 'left-pinky', 'right-pinky']);
	assert.deepEqual(['ü', 'ö', 'a'].map(char => fingerOf('de', 'ios', char)), ['right-thumb', 'right-thumb', 'left-thumb']);
});

test('platform detection checks touch systems before the desktop ones they mimic', () => {
	assert.equal(detectPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5), 'android');
	assert.equal(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 5), 'ios');
	assert.equal(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 0), 'osx');
	assert.equal(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0), 'windows');
	assert.equal(detectPlatform('Mozilla/5.0 (X11; Linux x86_64)', 0), 'linux');
});
