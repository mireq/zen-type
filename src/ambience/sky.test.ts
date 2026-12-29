import assert from 'node:assert/strict';
import { test } from 'node:test';
import { skyAt } from './sky.ts';

test('sky colors hit the key hours and blend between them', () => {
	assert.deepEqual(skyAt(12), { top: '#4f8fd6', horizon: '#bcdcf5' });
	assert.deepEqual(skyAt(2.5), { top: '#0a1025', horizon: '#1f2645' });
});

test('sky wraps around midnight', () => {
	assert.deepEqual(skyAt(0), skyAt(24));
	assert.deepEqual(skyAt(23.99), skyAt(-0.01));
});
