'use client';

import Link from 'next/link';
import { ArrowLeft, FileQuestion } from 'lucide-react';
import { useDictionary, useLocale } from '@/i18n/provider';
import { localePath } from '@/i18n/config';

export default function ArticleNotFound() {
    const dict = useDictionary();
    const locale = useLocale();
    const t = dict.articles;

    return (
        <main className="flex min-h-screen items-center justify-center bg-zinc-50 p-6 font-sans">
            <div className="w-full max-w-xl text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-zinc-950 text-white">
                    <FileQuestion className="h-6 w-6" aria-hidden />
                </span>
                <p className="mt-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">404</p>
                <h1 className="mt-2 text-3xl font-black tracking-tighter text-zinc-950 sm:text-4xl">
                    {t.notFoundTitle}
                </h1>
                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-500">
                    {t.notFoundDescription}
                </p>
                <Link
                    href={localePath(locale, '/articles')}
                    className="mt-8 inline-flex h-11 items-center gap-2 rounded-full bg-zinc-950 px-5 text-sm font-semibold text-white hover:bg-zinc-800"
                >
                    <ArrowLeft className="h-4 w-4" aria-hidden />
                    {t.back}
                </Link>
            </div>
        </main>
    );
}
