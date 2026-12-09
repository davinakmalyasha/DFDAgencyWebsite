import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './load-typescript.mjs';

const { parseCspReports } = await loadTypeScript('../src/lib/cspReport.ts');

test('parses legacy csp-report payloads and strips query strings', () => {
    const violations = parseCspReports({
        'csp-report': {
            'violated-directive': 'script-src',
            'blocked-uri': 'https://evil.example/x.js?token=secret',
            'document-uri': 'https://dfdagency.vercel.app/id/order?package=2#top',
            'source-file': 'https://dfdagency.vercel.app/id?x=1',
            disposition: 'report-only',
            'status-code': 200,
        },
    });
    assert.equal(violations.length, 1);
    assert.deepEqual(violations[0], {
        directive: 'script-src',
        blockedUri: 'https://evil.example/x.js',
        documentUri: 'https://dfdagency.vercel.app/id/order',
        sourceFile: 'https://dfdagency.vercel.app/id',
        disposition: 'report-only',
        statusCode: 200,
    });
});

test('parses modern Reporting API batches and ignores other report types', () => {
    const violations = parseCspReports([
        { type: 'csp-violation', body: { 'effective-directive': 'img-src', 'blocked-url': 'https://cdn.example/a.png', 'document-url': 'https://dfdagency.vercel.app/en' } },
        { type: 'network-error', body: {} },
        { type: 'csp-violation', body: { 'effective-directive': 'connect-src', 'blocked-url': 'https://api.example/x?y=1' } },
    ]);
    assert.equal(violations.length, 2);
    assert.equal(violations[0].directive, 'img-src');
    assert.equal(violations[0].documentUri, 'https://dfdagency.vercel.app/en');
    assert.equal(violations[0].statusCode, null);
    assert.equal(violations[1].blockedUri, 'https://api.example/x');
});

test('rejects malformed payloads without throwing', () => {
    assert.deepEqual(parseCspReports(null), []);
    assert.deepEqual(parseCspReports('nope'), []);
    assert.deepEqual(parseCspReports({ 'csp-report': 'x' }), []);
    assert.deepEqual(parseCspReports([{ type: 'csp-violation' }]), []);
});

test('caps field lengths so a hostile report cannot flood logs', () => {
    const [v] = parseCspReports({
        'csp-report': { 'violated-directive': 'x'.repeat(500), 'blocked-uri': `https://e.example/${'y'.repeat(500)}` },
    });
    assert.ok(v.directive.length <= 120);
    assert.ok(v.blockedUri.length <= 300);
});
