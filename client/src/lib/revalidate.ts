// Pure validation for the /api/revalidate payload. Tags mirror the Next.js
// fetch cache tags used by src/services/public.service.ts — anything outside
// this allowlist is rejected so the endpoint cannot be used to bust arbitrary
// cache entries (or probe tag names).

const TAG_PATTERN =
    /^public-(projects|articles|packages|settings|promo)$|^public-(project|article)-[a-z0-9][a-z0-9-]*$/;

export const MAX_REVALIDATE_TAGS = 50;

export function isAllowedRevalidateTag(tag: unknown): tag is string {
    return typeof tag === 'string' && tag.length <= 120 && TAG_PATTERN.test(tag);
}

/**
 * Parses `{tags: [...]}` payloads. Returns the de-duplicated tag list, or null
 * when the payload is malformed, empty, oversized, or contains a disallowed
 * tag. Pure and dependency-free for unit testing.
 */
export function parseRevalidateTags(payload: unknown): string[] | null {
    if (payload === null || typeof payload !== 'object') return null;
    const raw = (payload as Record<string, unknown>)['tags'];
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_REVALIDATE_TAGS) return null;
    const tags: string[] = [];
    for (const tag of raw) {
        if (!isAllowedRevalidateTag(tag)) return null;
        if (!tags.includes(tag)) tags.push(tag);
    }
    return tags.length > 0 ? tags : null;
}
