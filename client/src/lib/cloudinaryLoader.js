/**
 * next/image custom loader.
 *
 * Cloudinary uploads get responsive transformations. Anything else (Supabase
 * storage, local /public assets, data URLs) must be passed through untouched:
 * rebuilding those as Cloudinary URLs produced 404s.
 */
export default function cloudinaryLoader({ src, width, quality }) {
    if (typeof src !== 'string') {
        return src;
    }

    // Parse instead of substring-matching so a look-alike host (or a host
    // smuggled into a query string) cannot trigger a Cloudinary rewrite.
    let parsed;
    try {
        parsed = new URL(src);
    } catch {
        return src;
    }
    if (parsed.hostname !== 'res.cloudinary.com') {
        return src;
    }

    const marker = '/image/upload/';
    const markerIndex = parsed.pathname.indexOf(marker);
    if (markerIndex === -1) {
        return src;
    }

    // pathname excludes any query/hash, so the public id is built clean.
    let publicId = parsed.pathname.slice(markerIndex + marker.length);
    // Strip an existing transformation segment and a leading version segment
    // (v12345/) but keep folders that merely start with "v".
    const segments = publicId.split('/');
    if (segments.length > 1 && /^(?:[a-z]{1,3}_[^,/]+)(?:,[a-z]{1,3}_[^,/]+)*$/i.test(segments[0])) {
        segments.shift();
    }
    publicId = segments.join('/').replace(/^v\d+\//, '');

    const params = ['f_auto', 'c_limit', `w_${width}`, `q_${quality || 'auto'}`];
    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || 'db0u0ul3e';

    return `https://res.cloudinary.com/${cloudName}/image/upload/${params.join(',')}/${publicId}`;
}
