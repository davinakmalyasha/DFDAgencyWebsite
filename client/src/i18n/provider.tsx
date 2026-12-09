'use client';

import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import type { Locale } from './config';
import type { Dictionary } from './messages';

export { interpolate } from './interpolate';

interface LocaleContextValue {
    locale: Locale;
    dictionary: Dictionary;
}

// The dictionary is injected by the server layout (only the active locale is
// serialized to the client). This module must never import the dictionaries
// record — that would ship both locales to every visitor.
const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({
    locale,
    dictionary,
    children,
}: {
    locale: Locale;
    dictionary: Dictionary;
    children: ReactNode;
}) {
    const value = useMemo(() => ({ locale, dictionary }), [locale, dictionary]);
    return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

function useLocaleContext(): LocaleContextValue {
    const ctx = useContext(LocaleContext);
    if (!ctx) throw new Error('Locale hooks must be used inside LocaleProvider');
    return ctx;
}

export function useLocale(): Locale {
    return useLocaleContext().locale;
}

export function useDictionary(): Dictionary {
    return useLocaleContext().dictionary;
}
