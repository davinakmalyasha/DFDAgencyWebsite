/**
 * Pure rules for the client portal dashboard and order flow.
 * Keep this module dependency-free so the unit tests can compile it alone.
 */

/** The dashboard only pre-loads deliverables for this many orders. */
export const MILESTONE_FETCH_LIMIT = 10;

export interface MilestoneOrderPlan {
    /** Orders whose milestones are fetched with the initial dashboard load. */
    initial: string[];
    /** Orders whose milestones load on demand so the dashboard stays fast. */
    deferred: string[];
}

/** Split order ids into an initial batch and an on-demand remainder. */
export function planMilestoneLoad(orderIds: string[], limit = MILESTONE_FETCH_LIMIT): MilestoneOrderPlan {
    const unique = [...new Set(orderIds.filter(Boolean))];
    const safeLimit = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : MILESTONE_FETCH_LIMIT;
    return {
        initial: unique.slice(0, safeLimit),
        deferred: unique.slice(safeLimit),
    };
}

/** Only a READY deliverable that the client has not opened needs a read receipt. */
export function needsViewReceipt(milestone: {
    status?: string | null;
    viewedAt?: string | Date | null;
}): boolean {
    return milestone.status === 'READY' && !milestone.viewedAt;
}

export type ClientRequestErrorCode =
    | 'titleShort'
    | 'titleLong'
    | 'bodyShort'
    | 'bodyLong';

export interface ClientRequestErrors {
    title?: ClientRequestErrorCode;
    body?: ClientRequestErrorCode;
}

/**
 * Mirrors the backend validation: title 3-200 chars, body 10-5000 chars,
 * measured after trimming the same way the handler does.
 */
export function validateClientRequestInput(input: { title: string; body: string }): ClientRequestErrors {
    const title = input.title.trim();
    const body = input.body.trim();
    const errors: ClientRequestErrors = {};
    if (title.length < 3) errors.title = 'titleShort';
    else if (title.length > 200) errors.title = 'titleLong';
    if (body.length < 10) errors.body = 'bodyShort';
    else if (body.length > 5000) errors.body = 'bodyLong';
    return errors;
}

export type FeedbackEligibility = 'eligible' | 'not-completed' | 'cancelled';

/** The backend accepts feedback only for a completed order. */
export function feedbackEligibility(status: string): FeedbackEligibility {
    if (status === 'COMPLETED') return 'eligible';
    if (status === 'CANCELLED') return 'cancelled';
    return 'not-completed';
}

export interface SubmissionKeyState {
    key: string;
    fingerprint: string;
}

export type CreateSubmissionKey = () => string;

/**
 * Reuse the idempotency key while the submitted payload is unchanged. A retry
 * of the same submission therefore collapses server-side, while editing the
 * order and submitting again becomes a new order.
 */
export function resolveSubmissionKey(
    previous: SubmissionKeyState | null,
    fingerprint: string,
    createKey: CreateSubmissionKey
): SubmissionKeyState {
    if (previous && previous.fingerprint === fingerprint) return previous;
    return { key: createKey(), fingerprint };
}

/** Stable fingerprint of the user-editable order fields. */
export function submissionFingerprint(values: Array<string | number | boolean | null | undefined>): string {
    return JSON.stringify(values);
}
