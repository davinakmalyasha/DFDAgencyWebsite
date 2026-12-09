import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './load-typescript.mjs';

const { isAllowedRevalidateTag, parseRevalidateTags } = await loadTypeScript('../src/lib/revalidate.ts');

test('allows the public cache tag scheme used by public.service', () => {
    for (const tag of [
        'public-projects',
        'public-articles',
        'public-packages',
        'public-settings',
        'public-promo',
        'public-project-my-project-2',
        'public-article-hello-world',
    ]) {
        assert.equal(isAllowedRevalidateTag(tag), true, tag);
    }
});

test('rejects everything outside the allowlist', () => {
    for (const tag of ['', 'projects', 'public-project-', 'public-project-UPPER', 'public-admin', 'admin', '../x', 42, null]) {
        assert.equal(isAllowedRevalidateTag(tag), false, String(tag));
    }
});

test('parses and de-duplicates tag payloads', () => {
    assert.deepEqual(
        parseRevalidateTags({ tags: ['public-projects', 'public-project-a', 'public-projects'] }),
        ['public-projects', 'public-project-a']
    );
});

test('rejects malformed, empty, oversized, or mixed payloads', () => {
    assert.equal(parseRevalidateTags(null), null);
    assert.equal(parseRevalidateTags({}), null);
    assert.equal(parseRevalidateTags({ tags: [] }), null);
    assert.equal(parseRevalidateTags({ tags: 'public-projects' }), null);
    assert.equal(parseRevalidateTags({ tags: ['public-projects', 'evil'] }), null);
    assert.equal(parseRevalidateTags({ tags: Array.from({ length: 51 }, () => 'public-projects') }), null);
});
