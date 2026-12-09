/** Replaces `{name}` placeholders in a translated string. Pure — safe for server and client components. */
export function interpolate(template: string, values: Record<string, string | number>): string {
    return template.replace(/\{(\w+)\}/g, (match, key: string) =>
        key in values ? String(values[key]) : match
    );
}
