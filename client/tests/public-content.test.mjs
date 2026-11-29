import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './load-typescript.mjs';

const {
    normalizePromo,
    publishedArticles,
    whatsappHref,
    safeHttpUrl,
    FALLBACK_CONTACT,
} = await loadTypeScript('../src/lib/public-content.ts');

test('normalizePromo accepts the public single-object shape', () => {
    const promo = normalizePromo({ id: 1, text: '20% off', isActive: true, linkUrl: 'https://example.com' });
    assert.equal(promo.id, 1);
    assert.equal(promo.text, '20% off');
});

test('normalizePromo tolerates the old array shape and ignores inactive promos', () => {
    const fromArray = normalizePromo([
        { id: 1, text: 'Old', isActive: false },
        { id: 2, text: 'Live', isActive: true },
    ]);
    assert.equal(fromArray.id, 2);
    assert.equal(normalizePromo({ id: 3, text: 'Paused', isActive: false }), null);
    assert.equal(normalizePromo(null), null);
    assert.equal(normalizePromo({ text: 'missing id' }), null);
});

test('publishedArticles removes drafts and sorts newest first', () => {
    const articles = publishedArticles([
        { id: 1, title: 'Old', slug: 'old', isPublished: true, publishedAt: '2026-01-01T00:00:00Z' },
        { id: 2, title: 'Draft', slug: 'draft', isPublished: false, publishedAt: '2026-03-01T00:00:00Z' },
        { id: 3, title: 'New', slug: 'new', isPublished: true, publishedAt: '2026-02-01T00:00:00Z' },
    ]);
    assert.deepEqual(articles.map((article) => article.slug), ['new', 'old']);
    assert.deepEqual(publishedArticles(null), []);
});

test('whatsappHref strips formatting and rejects unusable numbers', () => {
    assert.equal(whatsappHref('+62 895-3243-50359'), 'https://wa.me/62895324350359');
    assert.equal(
        whatsappHref('62895324350359', 'Hi there'),
        'https://wa.me/62895324350359?text=Hi%20there'
    );
    assert.equal(whatsappHref(''), null);
    assert.equal(whatsappHref(null), null);
    assert.equal(whatsappHref('123'), null);
});

test('safeHttpUrl only allows http(s) links from settings', () => {
    assert.equal(safeHttpUrl('https://instagram.com/dfd'), 'https://instagram.com/dfd');
    assert.equal(safeHttpUrl('http://example.com/x'), 'http://example.com/x');
    assert.equal(safeHttpUrl('javascript:alert(1)'), null);
    assert.equal(safeHttpUrl('not a url'), null);
    assert.equal(safeHttpUrl(null), null);
});

test('fallback contact data has a usable WhatsApp number', () => {
    assert.match(FALLBACK_CONTACT.whatsappNumber, /^\d{6,}$/);
    assert.equal(whatsappHref(FALLBACK_CONTACT.whatsappNumber) !== null, true);
});
