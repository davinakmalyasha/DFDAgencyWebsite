'use client';

import Link from 'next/link';
import { ArrowLeft, FolderSearch } from 'lucide-react';
import { useDictionary, useLocale } from '@/i18n/provider';
import { localePath } from '@/i18n/config';

export default function ProjectNotFound() {
    const dict = useDictionary();
    const locale = useLocale();

    return (
        <main className="flex min-h-screen items-center justify-center bg-zinc-50 p-6 font-sans">
            <div className="w-full max-w-xl text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-zinc-950 text-white">
                    <FolderSearch className="h-6 w-6" aria-hidden />
                </span>
                <p className="mt-6 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">404</p>
                <h1 className="mt-2 text-3xl font-black tracking-tighter text-zinc-950 sm:text-4xl">
                    {dict.project.notFoundHeading}
                </h1>
                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-500">
                    {dict.project.notFoundDescription}
                </p>
                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                    <Link
                        href={localePath(locale, '/#portfolio')}
                        className="inline-flex h-11 items-center gap-2 rounded-full bg-zinc-950 px-5 text-sm font-semibold text-white hover:bg-zinc-800"
                    >
                        <ArrowLeft className="h-4 w-4" aria-hidden />
                        {dict.project.allProjects}
                    </Link>
                    <Link
                        href={localePath(locale, '/')}
                        className="inline-flex h-11 items-center gap-2 rounded-full border border-zinc-200 bg-white px-5 text-sm font-semibold text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50"
                    >
                        {dict.errors.backHome}
                    </Link>
                </div>
            </div>
        </main>
    );
}
