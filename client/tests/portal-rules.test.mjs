import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './load-typescript.mjs';

const {
    MILESTONE_FETCH_LIMIT,
    planMilestoneLoad,
    needsViewReceipt,
    validateClientRequestInput,
    feedbackEligibility,
    resolveSubmissionKey,
    submissionFingerprint,
} = await loadTypeScript('../src/lib/portal-rules.ts');

test('planMilestoneLoad caps the initial fan-out and defers the rest', () => {
    const ids = Array.from({ length: 15 }, (_, index) => `order-${index}`);
    const plan = planMilestoneLoad(ids, 10);
    assert.equal(plan.initial.length, 10);
    assert.equal(plan.deferred.length, 5);
    assert.equal(plan.initial[0], 'order-0');
    assert.equal(plan.deferred[0], 'order-10');
});

test('planMilestoneLoad deduplicates ids and tolerates a zero limit', () => {
    const plan = planMilestoneLoad(['a', 'a', 'b'], 0);
    assert.deepEqual(plan.initial, []);
    assert.deepEqual(plan.deferred, ['a', 'b']);

    const defaults = planMilestoneLoad(Array.from({ length: MILESTONE_FETCH_LIMIT + 1 }, (_, i) => String(i)));
    assert.equal(defaults.initial.length, MILESTONE_FETCH_LIMIT);
});

test('needsViewReceipt only fires for unseen READY milestones', () => {
    assert.equal(needsViewReceipt({ status: 'READY', viewedAt: null }), true);
    assert.equal(needsViewReceipt({ status: 'READY' }), true);
    assert.equal(needsViewReceipt({ status: 'READY', viewedAt: '2026-01-01T00:00:00Z' }), false);
    assert.equal(needsViewReceipt({ status: 'APPROVED', viewedAt: null }), false);
    assert.equal(needsViewReceipt({ status: 'IN_REVIEW', viewedAt: null }), false);
});

test('client request validation mirrors the backend bounds', () => {
    assert.deepEqual(validateClientRequestInput({ title: '', body: '' }), {
        title: 'titleShort',
        body: 'bodyShort',
    });
    assert.deepEqual(validateClientRequestInput({ title: 'abc', body: '1234567890' }), {});
    assert.deepEqual(validateClientRequestInput({ title: '   ', body: '          ' }), {
        title: 'titleShort',
        body: 'bodyShort',
    });
    assert.deepEqual(validateClientRequestInput({ title: 'a'.repeat(201), body: 'b'.repeat(5001) }), {
        title: 'titleLong',
        body: 'bodyLong',
    });
    assert.deepEqual(validateClientRequestInput({ title: 'a'.repeat(200), body: 'b'.repeat(5000) }), {});
});

test('feedback is only eligible for completed orders', () => {
    assert.equal(feedbackEligibility('COMPLETED'), 'eligible');
    assert.equal(feedbackEligibility('PROCESSING'), 'not-completed');
    assert.equal(feedbackEligibility('PENDING_PAYMENT'), 'not-completed');
    assert.equal(feedbackEligibility('CANCELLED'), 'cancelled');
});

test('retrying the same submission reuses its idempotency key', () => {
    let generated = 0;
    const generate = () => `key-${++generated}`;
    const fingerprint = submissionFingerprint([1, 'Ada', '+62', '8123', 'Acme', 'A brief']);

    const first = resolveSubmissionKey(null, fingerprint, generate);
    const retry = resolveSubmissionKey(first, fingerprint, generate);
    assert.equal(first.key, 'key-1');
    assert.equal(retry.key, 'key-1');
    assert.equal(generated, 1);

    const edited = resolveSubmissionKey(
        retry,
        submissionFingerprint([1, 'Ada', '+62', '8123', 'Acme', 'A different brief']),
        generate
    );
    assert.equal(edited.key, 'key-2');
    assert.notEqual(edited.fingerprint, retry.fingerprint);
});
