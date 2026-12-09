"use client";

import { useRef, useState, useEffect, useCallback, useSyncExternalStore } from "react";
import { motion } from "framer-motion";

function subscribeToClient(onChange: () => void) {
    const pointer = window.matchMedia("(pointer: fine)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    pointer.addEventListener("change", onChange);
    motionQuery.addEventListener("change", onChange);
    return () => {
        pointer.removeEventListener("change", onChange);
        motionQuery.removeEventListener("change", onChange);
    };
}
const getClientSnapshot = () =>
    window.matchMedia("(pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const getServerSnapshot = () => false;

export function Magnetic({ children, intensity = 0.5 }: { children: React.ReactNode, intensity?: number }) {
    const isEnabled = useSyncExternalStore(subscribeToClient, getClientSnapshot, getServerSnapshot);
    const ref = useRef<HTMLDivElement>(null);
    const [position, setPosition] = useState({ x: 0, y: 0 });
    const isIgnoring = useRef(false);

    const reset = useCallback(() => {
        setPosition({ x: 0, y: 0 });
    }, []);

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (isIgnoring.current) return;
        
        const target = ref.current;
        if (!target) return;

        const { clientX, clientY } = e;
        const { height, width, left, top } = target.getBoundingClientRect();

        const middleX = clientX - (left + width / 2);
        const middleY = clientY - (top + height / 2);

        setPosition({ x: middleX * intensity, y: middleY * intensity });
    };

    const handleInteractionStart = () => {
        reset();
        isIgnoring.current = true;
        // Lock magnetic updates during transition or click action
        setTimeout(() => {
            isIgnoring.current = false;
        }, 300); // Increased lock duration for modal stability
    };

    // Global watchdog: Ensures element snaps back even if mouse move is too fast or blocked by backdrops
    useEffect(() => {
        if (!isEnabled) return;
        const handleGlobalPointer = (e: PointerEvent) => {
            if (!ref.current || isIgnoring.current) return;
            
            const { clientX, clientY } = e;
            const { left, top, width, height } = ref.current.getBoundingClientRect();
            
            // If pointer is far outside the target element's bounds, force a reset
            const threshold = 100;
            if (
                clientX < left - threshold || 
                clientX > left + width + threshold || 
                clientY < top - threshold || 
                clientY > top + height + threshold
            ) {
                reset();
            }
        };

        const handleGlobalPointerUp = () => {
            // Ensure reset on release in case of complex drag/click interactions
            reset();
        };

        window.addEventListener("pointermove", handleGlobalPointer);
        window.addEventListener("pointerup", handleGlobalPointerUp);

        return () => {
            window.removeEventListener("pointermove", handleGlobalPointer);
            window.removeEventListener("pointerup", handleGlobalPointerUp);
        };
    }, [isEnabled, reset]);

    const { x, y } = position;

    if (!isEnabled) {
        return (
            <div style={{ position: "relative", display: "inline-block" }} ref={ref}>
                {children}
            </div>
        );
    }

    return (
        <div
            style={{ position: "relative", display: "inline-block" }}
            ref={ref}
            onPointerMove={handlePointerMove}
            onPointerLeave={reset}
            onPointerDown={handleInteractionStart}
        >
            <motion.div
                animate={{ x, y }}
                transition={{ type: "spring", stiffness: 200, damping: 10, mass: 0.1 }}
            >
                {children}
            </motion.div>
        </div>
    );
}
