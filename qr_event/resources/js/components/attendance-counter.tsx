import { useEffect, useRef, useState } from 'react';
import { RollingDrumCounter } from '@/components/rolling-drum-counter';
import type { CounterStyle } from '@/hooks/useCounterStyle';
import { cn } from '@/lib/utils';

interface SplitFlapDigitProps {
    digit: string;
    isLeadingZero: boolean;
    size: 'sm' | 'md' | 'lg' | 'tv';
}

const FLAP_SIZES = {
    sm: 'h-8 w-6 text-lg rounded-md',
    md: 'h-11 w-8 text-2xl rounded-lg',
    lg: 'h-14 w-10 text-3xl rounded-lg',
    tv: 'h-28 w-20 sm:h-36 sm:w-24 text-6xl sm:text-7xl rounded-2xl',
} as const;

function SplitFlapDigit({ digit, isLeadingZero, size }: SplitFlapDigitProps) {
    const prevRef = useRef(digit);
    const [flipping, setFlipping] = useState(false);

    useEffect(() => {
        if (prevRef.current !== digit) {
            prevRef.current = digit;
            setFlipping(true);
            const t = window.setTimeout(() => setFlipping(false), 320);
            return () => window.clearTimeout(t);
        }
    }, [digit]);

    return (
        <div
            className={cn(
                'relative flex items-center justify-center overflow-hidden bg-neutral-950 font-mono font-black tabular-nums ring-1 ring-neutral-800 transition-transform duration-300 dark:bg-neutral-100 dark:ring-neutral-300',
                FLAP_SIZES[size],
                isLeadingZero
                    ? 'text-neutral-600 dark:text-neutral-400'
                    : 'text-white dark:text-neutral-950',
                flipping && 'scale-y-95',
            )}
        >
            {/* Top half slight highlight */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-white/[0.04] dark:bg-black/[0.03]"
            />
            {/* Mechanical center split hinge + side pins */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-[2px] -translate-y-1/2 bg-black/80 dark:bg-neutral-300"
            />
            <span className="relative z-0">{digit}</span>
        </div>
    );
}

interface AttendanceCounterProps {
    value: number;
    style: CounterStyle;
    minDigits?: number;
    size?: 'sm' | 'md' | 'lg' | 'tv';
    showLivePulse?: boolean;
    ariaLabel?: string;
    className?: string;
}

/**
 * Lightweight multi-style attendance counter for Dashboard, Attendees, and TV display.
 * Note: For inline cards, `'bucket'` falls back to the crisp mechanical drum so admin tables stay lightweight;
 * the full Ball Bucket physics canvas runs on the dedicated TV Live Counter screen.
 */
export function AttendanceCounter({
    value,
    style,
    minDigits = 4,
    size = 'md',
    showLivePulse = false,
    ariaLabel,
    className,
}: AttendanceCounterProps) {
    const safeValue = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
    const raw = String(safeValue);
    const totalSlots = Math.max(minDigits, raw.length);
    const padded = raw.padStart(totalSlots, '0');
    const firstNonZeroIdx = padded.search(/[1-9]/);

    if (style === 'minimal') {
        const textSizes = {
            sm: 'text-2xl',
            md: 'text-4xl',
            lg: 'text-5xl',
            tv: 'text-8xl sm:text-9xl',
        } as const;

        return (
            <div
                className={cn(
                    'inline-flex items-center gap-2 font-mono font-black tracking-tight tabular-nums text-foreground',
                    textSizes[size],
                    className,
                )}
                role="status"
                aria-live="polite"
                aria-label={ariaLabel ?? String(safeValue)}
            >
                <span>{safeValue.toLocaleString()}</span>
                {showLivePulse && (
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
                )}
            </div>
        );
    }

    if (style === 'split-flap') {
        return (
            <div
                className={cn(
                    'inline-flex items-center select-none',
                    size === 'tv' ? 'gap-2 sm:gap-3' : 'gap-1',
                    className,
                )}
                role="status"
                aria-live="polite"
                aria-label={ariaLabel ?? String(safeValue)}
            >
                {padded.split('').map((char, idx) => {
                    const isLeadingZero =
                        safeValue === 0
                            ? idx < totalSlots - 1
                            : firstNonZeroIdx === -1 || idx < firstNonZeroIdx;

                    return (
                        <SplitFlapDigit
                            key={`flap-${totalSlots}-${idx}`}
                            digit={char}
                            isLeadingZero={isLeadingZero}
                            size={size}
                        />
                    );
                })}
                {showLivePulse && (
                    <span className="ml-1 h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                )}
            </div>
        );
    }

    // Default: high-contrast mechanical rolling drum (also used inline when TV style is 'bucket')
    const drumSize = size === 'tv' ? 'lg' : size;
    return (
        <RollingDrumCounter
            value={safeValue}
            minDigits={minDigits}
            size={drumSize}
            showLivePulse={showLivePulse}
            ariaLabel={ariaLabel}
            className={cn(size === 'tv' && 'origin-center scale-150 sm:scale-[2]', className)}
        />
    );
}

interface CounterStyleSwitcherProps {
    style: CounterStyle;
    onChange: (style: CounterStyle) => void;
    includeBucket?: boolean;
    compact?: boolean;
}

const STYLE_LABELS: Array<{ id: CounterStyle; label: string }> = [
    { id: 'drum', label: 'Drum' },
    { id: 'split-flap', label: 'Split-Flap' },
    { id: 'minimal', label: 'Minimal' },
    { id: 'bucket', label: 'Ball Bucket' },
    { id: 'room', label: 'Live Room' },
];

export function CounterStyleSwitcher({
    style,
    onChange,
    includeBucket = false,
    compact = false,
}: CounterStyleSwitcherProps) {
    const tvOnlyStyles: CounterStyle[] = ['bucket', 'room'];
    const options = includeBucket
        ? STYLE_LABELS
        : STYLE_LABELS.filter((o) => !tvOnlyStyles.includes(o.id));

    // If user previously chose a TV-only canvas mode, highlight 'drum' on lightweight inline views
    const activeStyle = !includeBucket && tvOnlyStyles.includes(style) ? 'drum' : style;

    return (
        <div
            className="inline-flex items-center gap-0.5 rounded-full bg-muted p-0.5 dark:bg-muted/60"
            role="radiogroup"
            aria-label="Counter display style"
        >
            {options.map((opt) => {
                const isActive = activeStyle === opt.id;
                return (
                    <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={isActive}
                        onClick={() => onChange(opt.id)}
                        className={cn(
                            'rounded-full font-semibold transition-colors',
                            compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs',
                            isActive
                                ? 'bg-primary text-primary-foreground'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        {opt.label}
                    </button>
                );
            })}
        </div>
    );
}
