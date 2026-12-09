import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('../src/lib/cloudinaryLoader.js', import.meta.url), 'utf8');
const loader = new Function(`${source.replace('export default function cloudinaryLoader', 'function cloudinaryLoader')}\nreturn cloudinaryLoader;`)();

process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = 'demo-cloud';

test('passes Supabase and local image URLs through unchanged', () => {
    const supabase = 'https://example.supabase.co/storage/v1/object/public/uploads/cover.webp';
    assert.equal(loader({ src: supabase, width: 800 }), supabase);
    assert.equal(loader({ src: '/logo.png', width: 48 }), '/logo.png');
    assert.equal(loader({ src: 'https://cdn.example.com/a.jpg', width: 400 }), 'https://cdn.example.com/a.jpg');
});

test('applies Cloudinary transformations to Cloudinary image URLs', () => {
    assert.equal(
        loader({ src: 'https://res.cloudinary.com/demo/image/upload/v1712345678/folder/photo.jpg', width: 640, quality: 75 }),
        'https://res.cloudinary.com/demo-cloud/image/upload/f_auto,c_limit,w_640,q_75/folder/photo.jpg'
    );
    assert.equal(
        loader({ src: 'https://res.cloudinary.com/demo/image/upload/photo.jpg', width: 320 }),
        'https://res.cloudinary.com/demo-cloud/image/upload/f_auto,c_limit,w_320,q_auto/photo.jpg'
    );
});

test('keeps Cloudinary folders that start with a v', () => {
    assert.equal(
        loader({ src: 'https://res.cloudinary.com/demo/image/upload/v1712345678/very-good/photo.png', width: 480 }),
        'https://res.cloudinary.com/demo-cloud/image/upload/f_auto,c_limit,w_480,q_auto/very-good/photo.png'
    );
});

test('replaces an existing Cloudinary transformation instead of stacking it', () => {
    assert.equal(
        loader({ src: 'https://res.cloudinary.com/demo/image/upload/c_fill,w_500/v1712345678/folder/photo.jpg', width: 800 }),
        'https://res.cloudinary.com/demo-cloud/image/upload/f_auto,c_limit,w_800,q_auto/folder/photo.jpg'
    );
});

test('does not rewrite non-image Cloudinary assets', () => {
    const raw = 'https://res.cloudinary.com/demo/raw/upload/report.pdf';
    assert.equal(loader({ src: raw, width: 100 }), raw);
});

test('does not rewrite host-spoof URLs that merely mention Cloudinary', () => {
    const lookAlike = 'https://res.cloudinary.com.evil.example/demo/image/upload/photo.jpg';
    assert.equal(loader({ src: lookAlike, width: 800 }), lookAlike);
    const smuggled = 'https://cdn.example.com/redirect?u=https://res.cloudinary.com/demo/image/upload/photo.jpg';
    assert.equal(loader({ src: smuggled, width: 800 }), smuggled);
    const prefixTrick = 'https://evilres.cloudinary.com/demo/image/upload/photo.jpg';
    assert.equal(loader({ src: prefixTrick, width: 800 }), prefixTrick);
});

test('strips the query string from the Cloudinary public id', () => {
    assert.equal(
        loader({ src: 'https://res.cloudinary.com/demo/image/upload/v1712345678/folder/photo.jpg?foo=bar&x=1', width: 640 }),
        'https://res.cloudinary.com/demo-cloud/image/upload/f_auto,c_limit,w_640,q_auto/folder/photo.jpg'
    );
});
