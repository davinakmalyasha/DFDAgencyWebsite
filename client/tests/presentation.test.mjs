import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './load-typescript.mjs';

const {
    categoryMatchesFilter,
    formatLocalDateTimeInput,
    isServiceUnavailable,
    normalizeWhatsappNumber,
    packageIdForPromo,
    packageNameForPromo,
    projectDisplayYear,
    promoDateTimeInputToISO,
} = await loadTypeScript('../src/lib/presentation.ts');

test('normalizes Indonesian WhatsApp numbers for wa.me', () => {
    assert.equal(normalizeWhatsappNumber('0812-3456-7890'), '6281234567890');
    assert.equal(normalizeWhatsappNumber('+62 812 3456 7890'), '6281234567890');
    assert.equal(normalizeWhatsappNumber('6281234567890'), '6281234567890');
    assert.equal(normalizeWhatsappNumber('81234567890'), '6281234567890');
    assert.equal(normalizeWhatsappNumber(''), '');
    assert.equal(normalizeWhatsappNumber(null), '');
});

test('clears a promo package without producing NaN', () => {
    assert.equal(packageIdForPromo('none'), null);
    assert.equal(packageIdForPromo(''), null);
    assert.equal(packageIdForPromo(undefined), null);
    assert.equal(packageIdForPromo(Number.NaN), null);
    assert.equal(packageIdForPromo('0'), null);
    assert.equal(packageIdForPromo('12'), 12);
    assert.equal(packageIdForPromo(12), 12);
});

test('resolves promo package names from the packages list', () => {
    const packages = [{ id: 3, name: 'Landing Page Pro' }];
    assert.equal(packageNameForPromo(3, packages), 'Landing Page Pro');
    assert.equal(packageNameForPromo(null, packages), 'Text Only');
    assert.equal(packageNameForPromo(99, packages), 'Package #99');
});

test('matches display categories against database values', () => {
    assert.equal(categoryMatchesFilter('E_COMMERCE', 'E-COMMERCE'), true);
    assert.equal(categoryMatchesFilter('e-commerce', 'E_COMMERCE'), true);
    assert.equal(categoryMatchesFilter('SAAS', 'SaaS'), true);
    assert.equal(categoryMatchesFilter('FNB', 'RETAIL'), false);
    assert.equal(categoryMatchesFilter(null, 'ALL'), false);
});

test('uses the completion date when present and real fallback years otherwise', () => {
    assert.equal(projectDisplayYear({ completionDate: '2024-04-02T00:00:00Z', createdAt: '2022-01-01T00:00:00Z' }), '2024');
    assert.equal(projectDisplayYear({ createdAt: '2023-08-17T10:00:00Z' }), '2023');
    assert.equal(projectDisplayYear({ updatedAt: '2021-12-31T10:00:00Z' }), '2021');
    assert.equal(projectDisplayYear({}), '');
    assert.equal(projectDisplayYear({ completionDate: 'not-a-date' }), '');
});

test('datetime-local round-trips in local time instead of shifting to UTC', () => {
    const localValue = '2026-01-15T10:30';
    const iso = promoDateTimeInputToISO(localValue);
    assert.ok(iso);
    assert.equal(formatLocalDateTimeInput(iso), localValue);
    assert.equal(promoDateTimeInputToISO(''), null);
    assert.equal(promoDateTimeInputToISO('nonsense'), null);
    assert.equal(formatLocalDateTimeInput('nonsense'), '');
});

test('detects not-configured and 503 service responses', () => {
    assert.equal(isServiceUnavailable({ response: { status: 503 } }), true);
    assert.equal(isServiceUnavailable({ response: { status: 501 } }), true);
    assert.equal(isServiceUnavailable({ response: { status: 400, data: { error: 'NOT_CONFIGURED' } } }), true);
    assert.equal(isServiceUnavailable({ response: { status: 500, data: { error: { code: 'NO_API_KEY' } } } }), true);
    assert.equal(isServiceUnavailable({ response: { status: 404 } }), false);
    assert.equal(isServiceUnavailable(new Error('boom')), false);
});
