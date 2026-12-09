import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './load-typescript.mjs';

const { interpolate } = await loadTypeScript('../src/i18n/interpolate.ts');

test('replaces named placeholders and leaves unknown ones intact', () => {
    assert.equal(interpolate('Published {date} by {name}', { date: '1 Jan', name: 'DFD' }), 'Published 1 Jan by DFD');
    assert.equal(interpolate('Hello {missing}', {}), 'Hello {missing}');
    assert.equal(interpolate('n={n}', { n: 42 }), 'n=42');
});
