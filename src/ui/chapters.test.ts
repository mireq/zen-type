import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chapterRows, recentCpm, timeLeft, typingTime } from './chapters.ts';

const book = { textHash: 'hash', chapters: [{ title: 'One', start: 0, end: 100 }, { title: 'Two', start: 100, end: 400 }, { title: 'Three', start: 400, end: 500 }] };
const stats = { bookId: 'b', chapter: 0, attempts: 200, errors: 10, matchedChars: 500, activeMs: 60_000, lastTypedDay: '2026-12-17' };

test('rows show progress, speed and accuracy per chapter', () => {
	const { rows, typed } = chapterRows(book, [{ chapter: 0, textHash: 'hash', offset: 100 }, { chapter: 1, textHash: 'hash', offset: 175 }], [stats]);
	assert.deepEqual(rows.map(row => row.progress), [1, 0.25, 0]);
	assert.equal(rows[0]!.accuracy, 95);
	assert.equal(rows[0]!.wpm, 100);
	assert.equal(rows[0]!.lastTyped, '2026-12-17');
	assert.equal(rows[1]!.wpm, undefined);
	assert.equal(rows[1]!.lastTyped, undefined);
	assert.equal(typed, 175 / 500);
});

test('records of another text version or without an offset show no progress', () => {
	const { rows, typed } = chapterRows(book, [{ chapter: 0, textHash: 'old', offset: 50 }, { chapter: 1, textHash: 'hash' }], []);
	assert.deepEqual(rows.map(row => row.progress), [0, 0, 0]);
	assert.equal(typed, 0);
});

test('time left divides the remaining characters by the reader speed', () => {
	// 40 wpm is 200 cpm: a 141 953 character book, 1% typed, takes about 11.7 hours.
	assert.equal(timeLeft(141_953 * 0.99, 200), '~ 12 h left');
	assert.equal(timeLeft(3000, 200), '~ 15 min left');
	assert.equal(timeLeft(10, 200), '~ 1 min left');
	assert.equal(timeLeft(1000, 0), undefined);
});

test('typing time switches from minutes to hours at one hour', () => {
	assert.equal(typingTime(11_800, 200), '59 min');
	assert.equal(typingTime(12_000, 200), '1 h');
	assert.equal(typingTime(0, 200), '1 min');
	assert.equal(typingTime(1000, 0), undefined);
});

test('recent pace takes the newest window of typing and waits for enough of it', () => {
	const minute = 60_000;
	// 200 cpm long ago, then 300 cpm for the last 20 minutes: a 30-minute window takes 10 minutes of the old session.
	const sessions = [{ matchedChars: 200 * 60, activeMs: 60 * minute }, { matchedChars: 300 * 20, activeMs: 20 * minute }];
	assert.equal(Math.round(recentCpm(sessions, 30 * minute, minute)), Math.round((200 * 10 + 300 * 20) / 30));
	assert.equal(recentCpm(sessions, 120 * minute, minute), (200 * 60 + 300 * 20) / 80);
	assert.equal(recentCpm([{ matchedChars: 20, activeMs: 5000 }], 30 * minute, minute), 0);
	assert.equal(recentCpm([], 30 * minute, minute), 0);
});
