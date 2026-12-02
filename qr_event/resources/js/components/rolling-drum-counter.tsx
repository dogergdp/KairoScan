import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

// 11-slot strip (0..9 + trailing 0) allows seamless forward wraparound from 9 -> 0 without snapping backwards
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0] as const;

interface RollingDrumCounterProps {
    value: number;
    minDigits?: number;
    size?: 'sm' | 'md' | 'lg';
    className?: string;
    showLivePulse?: boolean;
    ariaLabel?: string;
}

const SIZE_CLASSES = {
    sm: {
        housing: 'rounded-lg p-[3px]',
        window: 'rounded-[5px]',
        drum: 'h-7 w-[22px] text-[17px]',
        digitHeight: 'h-7 leading-7',
        pulse: 'ml-1.5 mr-0.5 h-1.5 w-1.5',
    },
    md: {
        housing: 'rounded-xl p-[4px]',
        window: 'rounded-[7px]',
        drum: 'h-10 w-[28px] text-[24px]',
        digitHeight: 'h-10 leading-10',
        pulse: 'ml-2 mr-1 h-2 w-2',
    },
    lg: {
        housing: 'rounded-xl p-[5px]',
        window: 'rounded-[8px]',
        drum: 'h-12 w-[34px] text-[30px]',
        digitHeight: 'h-12 leading-[3rem]',
        pulse: 'ml-2 mr-1 h-2 w-2',
    },
} as const;

/**
 * Compute each odometer wheel's continuous position (0..10) using real Geneva-drive carry mechanics:
 * - The ones wheel rolls continuously through every integer (0 -> 1 -> 2 -> ... -> 9 -> 0).
 * - Higher wheels stay locked on their digit until all lower wheels pass 9..10, then smoothly carry over.
 */
function getWheelPosition(continuousValue: number, placePower: number): number {
    const safe = Math.max(0, continuousValue);
    const place = Math.pow(10, placePower);
    const digit = Math.floor(safe / place) % 10;

    if (placePower === 0) {
        return safe % 10;
    }

    const lowerRemainder = safe % place;
    const carryThreshold = place - 1;
    const carry = lowerRemainder > carryThreshold ? lowerRemainder - carryThreshold : 0;

    return digit + carry;
}

/**
 * Lightweight, high-contrast mechanical rolling drum counter.
 * Counts smoothly upward/downward through intermediate numbers like a physical odometer
 * (0 -> 40 counts sequentially through every carry-over instead of jumping straight to 40).
 * Animation loop shuts off completely once settled (0% idle CPU).
 */
export function RollingDrumCounter({
    value,
    minDigits = 4,
    size = 'md',
    className,
    showLivePulse = false,
    ariaLabel,
}: RollingDrumCounterProps) {
    const targetValue = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));

    const [displayValue, setDisplayValue] = useState(targetValue);
    const displayValueRef = useRef(targetValue);
    const [isCounting, setIsCounting] = useState(false);

    useEffect(() => {
        const startValue = displayValueRef.current;
        const delta = targetValue - startValue;

        if (delta === 0) {
            return;
        }

        const prefersReducedMotion =
            typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

        if (prefersReducedMotion) {
            displayValueRef.current = targetValue;
            setDisplayValue(targetValue);
            return;
        }

        // Scale duration naturally with count distance:
        // +1 -> ~380ms crisp click, +10 -> ~950ms, +40 -> ~2.4s counting cleanly through every digit, capped at 3.2s
        const absDelta = Math.abs(delta);
        const durationMs = Math.min(3200, Math.max(380, 320 + absDelta * 55));
        const startTime = performance.now();
        let rafId = 0;

        setIsCounting(true);

        const tick = (now: number) => {
            const elapsed = now - startTime;
            const progress = Math.min(1, elapsed / durationMs);
            // Smooth cubic ease-out so it ticks briskly at first and lands with a crisp final mechanical click
            const eased = 1 - Math.pow(1 - progress, 2.4);
            const current = progress >= 1 ? targetValue : startValue + delta * eased;

            displayValueRef.current = current;
            setDisplayValue(current);

            if (progress < 1) {
                rafId = window.requestAnimationFrame(tick);
            } else {
                setIsCounting(false);
            }
        };

        rafId = window.requestAnimationFrame(tick);

        return () => {
            window.cancelAnimationFrame(rafId);
        };
    }, [targetValue]);

    const visibleInt = Math.floor(Math.max(0, displayValue));
    const maxDigitsNeeded = Math.max(String(targetValue).length, String(visibleInt).length);
    const totalSlots = Math.max(minDigits, maxDigitsNeeded);
    const styles = SIZE_CLASSES[size];

    return (
        <div
            className={cn(
                // Outer mechanical casing: dark in light mode, light in dark mode
                'inline-flex items-center select-none bg-neutral-950 ring-1 ring-neutral-800 dark:bg-neutral-200 dark:ring-neutral-300',
                styles.housing,
                className,
            )}
            role="status"
            aria-live="polite"
            aria-label={ariaLabel ?? String(targetValue)}
        >
            {/* Tightly packed mechanical odometer window (zero gaps, 1px wheel seams) */}
            <div
                className={cn(
                    'relative inline-flex overflow-hidden divide-x divide-black bg-neutral-900 ring-1 ring-inset ring-white/10 dark:divide-neutral-300 dark:bg-white dark:ring-black/15',
                    styles.window,
                )}
            >
                {/* Continuous cylindrical roller shading across all wheels */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[32%] bg-gradient-to-b from-black/75 via-black/25 to-transparent dark:from-black/25 dark:via-black/5 dark:to-transparent"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[32%] bg-gradient-to-t from-black/75 via-black/25 to-transparent dark:from-black/25 dark:via-black/5 dark:to-transparent"
                />
                {/* Subtle specular sheen strip along the front crown of the drums */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-[44%] z-20 h-[12%] bg-white/[0.04] dark:bg-white/40"
                />
                {/* Hairline mechanical index bar across the middle */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-1/2 z-20 h-px bg-black/35 dark:bg-black/12"
                />

                {Array.from({ length: totalSlots }, (_, index) => {
                    const placePower = totalSlots - 1 - index;
                    const wheelPos = getWheelPosition(displayValue, placePower);
                    const placeValue = Math.pow(10, placePower);
                    const isLeadingZero =
                        placePower > 0 && visibleInt < placeValue && wheelPos < 0.05;
                    // 11 items -> each step is (100 / 11)% of the strip height
                    const translatePercent = (wheelPos / DIGITS.length) * 100;

                    return (
                        <div
                            key={`wheel-${totalSlots}-${index}`}
                            className={cn(
                                'relative overflow-hidden font-mono font-black tracking-tighter tabular-nums',
                                styles.drum,
                                isLeadingZero
                                    ? 'text-neutral-600 dark:text-neutral-300'
                                    : 'text-white dark:text-neutral-950',
                            )}
                        >
                            <div
                                className="flex flex-col will-change-transform"
                                style={{
                                    transform: `translate3d(0, -${translatePercent}%, 0)`,
                                }}
                            >
                                {DIGITS.map((d, dIdx) => (
                                    <span
                                        key={dIdx}
                                        className={cn(
                                            'flex items-center justify-center',
                                            styles.digitHeight,
                                        )}
                                    >
                                        {d}
                                    </span>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>

            {showLivePulse && (
                <span
                    aria-hidden="true"
                    className={cn(
                        'rounded-full transition-colors duration-300',
                        styles.pulse,
                        isCounting
                            ? 'bg-emerald-400 dark:bg-emerald-600'
                            : 'bg-emerald-500/45 dark:bg-emerald-600/40',
                    )}
                />
            )}
        </div>
    );
}
