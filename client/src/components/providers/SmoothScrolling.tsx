"use client"

import { ReactLenis } from 'lenis/react'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { stripLocale } from '@/i18n/config'

// Routes where smooth scrolling should be disabled (locale-stripped paths)
const DISABLED_ROUTES = ['/order', '/admin', '/client']

export function SmoothScrolling({ children }: { children: ReactNode }) {
    const pathname = usePathname()
    const path = stripLocale(pathname || '/')
    const isDisabled = DISABLED_ROUTES.some((route) => path === route || path.startsWith(`${route}/`))

    if (isDisabled) {
        return <>{children}</>
    }

    return (
        <ReactLenis root options={{ lerp: 0.04, duration: 2.0, smoothWheel: true, orientation: 'vertical', gestureOrientation: 'vertical', touchMultiplier: 2, infinite: false }}>
            {children}
        </ReactLenis>
    )
}
