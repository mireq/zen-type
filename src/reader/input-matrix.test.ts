import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CapsLockHint, InputAdapter, type TypedInput } from './input.ts';
import { inputSequence, LAYOUTS, type DeadKeyStyle, type InputEventFields } from './input-matrix.ts';

const SAMPLE = 'Vysokorodé Paní, Eleonoře z Kounic: "ano" (1) ty?\n@ů';
const DEAD_KEY_STYLES: DeadKeyStyle[] = ['composition', 'windows', 'webkit'];

/** Replays events the way the reader wires the sink, so prevented keys count too. */
function replay(events: InputEventFields[]): { typed: TypedInput[]; preventedKeys: number } {
	let time = 0;
	const adapter = new InputAdapter(() => ++time);
	const typed: TypedInput[] = [];
	let preventedKeys = 0;
	for (const event of events) {
		if (event.type === 'keydown' && adapter.keyDown({ ...event, metaKey: false, repeat: false })) preventedKeys++;
		else if (event.type === 'beforeinput') typed.push(...adapter.beforeInput(event).events);
		else if (event.type === 'compositionstart') adapter.compositionStart();
		else if (event.type === 'compositionend') typed.push(...adapter.compositionEnd(event.data));
	}
	return { typed, preventedKeys };
}

const reported = (typed: TypedInput[]) => typed.map(event => ({ char: 'char' in event ? event.char : event.cmd, code: event.physical.code, composed: event.physical.composed }));

test('every layout and dead key style types the sample once, with the physical key of each char', () => {
	for (const layout of Object.keys(LAYOUTS)) for (const deadKeys of DEAD_KEY_STYLES) {
		const sequence = inputSequence(SAMPLE, { layout, deadKeys });
		const { typed, preventedKeys } = replay(sequence.events);
		assert.deepEqual(reported(typed), sequence.expected, `${layout} ${deadKeys}`);
		assert.equal(typed.map(event => 'char' in event ? event.char : '').join(''), SAMPLE, `${layout} ${deadKeys}`);
		assert.equal(preventedKeys, 0, `${layout} ${deadKeys}`);
	}
});

test('the matrix keys differ by layout and only unmapped chars type without a key', () => {
	const codeOf = (layout: string, char: string) => inputSequence(char, { layout }).expected[0]!.code;
	assert.deepEqual(['qwerty', 'qwertz', 'azerty', 'dvorak'].map(layout => codeOf(layout, 'z')), ['KeyZ', 'KeyY', 'KeyW', 'Slash']);
	assert.equal(codeOf('qwertz', '@'), 'KeyQ');
	assert.equal(codeOf('qwerty', '—'), '');
	for (const layout of Object.keys(LAYOUTS)) {
		const missing = inputSequence(SAMPLE, { layout }).expected.filter(expected => !expected.code);
		assert.deepEqual(missing, [], layout);
	}
});

test('AltGr chars type on Windows even though AltGr also sets Ctrl', () => {
	const sequence = inputSequence('@', { layout: 'qwertz', deadKeys: 'windows' });
	const keyDown = sequence.events[0]!;
	assert.ok(keyDown.type === 'keydown' && keyDown.ctrlKey && keyDown.altGraph);
	assert.equal(reported(replay(sequence.events).typed)[0]!.char, '@');
});

test('Caps Lock text types without Shift on capitals and keeps the Caps Lock note hidden', () => {
	const sequence = inputSequence('Paní EU', { capsLock: true });
	const shifted = sequence.events.flatMap(event => event.type === 'keydown' ? [event.shiftKey] : []);
	// Lowercase letters need Shift; the dead key, not a letter, does not flip.
	assert.deepEqual(shifted, [false, true, true, false, true, false, false, false]);
	const { typed } = replay(sequence.events);
	const hint = new CapsLockHint();
	const shown = typed.map((event, index) => 'char' in event && hint.observe(event.char, 'Paní EU'[index], true));
	assert.deepEqual(shown, Array(7).fill(false));
});

test('an IME commit types every char of the composition once, after compositionend', () => {
	const sequence = inputSequence('a pan b', { ime: { at: 2, length: 3 } });
	assert.deepEqual(sequence.events.filter(event => event.type === 'compositionend'), [{ type: 'compositionend', data: 'pan' }]);
	assert.deepEqual(reported(replay(sequence.events).typed), sequence.expected);
	assert.deepEqual(sequence.expected.slice(2, 5), [{ char: 'p', code: 'KeyN', composed: true }, { char: 'a', code: '', composed: true }, { char: 'n', code: '', composed: true }]);
});
