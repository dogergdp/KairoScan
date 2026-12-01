import React, { useRef } from 'react';

interface PasscodeOtpInputProps {
    value: string;
    onChange: (formattedCode: string) => void;
    disabled?: boolean;
    autoFocus?: boolean;
    idPrefix?: string;
}

const CODE_LENGTH = 8;

function sanitizeChars(raw: string): string {
    return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
}

function formatCode(clean: string): string {
    if (clean.length > 4) {
        return `${clean.slice(0, 4)}-${clean.slice(4)}`;
    }
    return clean;
}

export function PasscodeOtpInput({
    value,
    onChange,
    disabled = false,
    autoFocus = false,
    idPrefix = 'passcode-char',
}: PasscodeOtpInputProps) {
    const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
    const clean = sanitizeChars(value);
    const chars = Array.from({ length: CODE_LENGTH }, (_, idx) => clean[idx] ?? '');

    const commitChars = (nextChars: string[], focusIndex?: number) => {
        const nextClean = sanitizeChars(nextChars.join(''));
        onChange(formatCode(nextClean));

        if (typeof focusIndex === 'number') {
            const clamped = Math.max(0, Math.min(CODE_LENGTH - 1, focusIndex));
            requestAnimationFrame(() => {
                inputRefs.current[clamped]?.focus();
                inputRefs.current[clamped]?.select();
            });
        }
    };

    const handleChange = (index: number, rawInput: string) => {
        const sanitized = sanitizeChars(rawInput);

        // Reject special characters completely
        if (rawInput.length > 0 && sanitized.length === 0) {
            return;
        }

        const nextChars = [...chars];

        if (sanitized.length === 0) {
            nextChars[index] = '';
            commitChars(nextChars);
            return;
        }

        // Handle multi-character input (autofill or quick paste)
        if (sanitized.length > 1) {
            for (let offset = 0; offset < sanitized.length && index + offset < CODE_LENGTH; offset++) {
                nextChars[index + offset] = sanitized[offset];
            }
            const nextFocus = Math.min(CODE_LENGTH - 1, index + sanitized.length);
            commitChars(nextChars, nextFocus);
            return;
        }

        nextChars[index] = sanitized[0];
        const nextFocus = index < CODE_LENGTH - 1 ? index + 1 : index;
        commitChars(nextChars, nextFocus);
    };

    const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace') {
            e.preventDefault();
            const nextChars = [...chars];
            if (nextChars[index]) {
                nextChars[index] = '';
                commitChars(nextChars, index);
            } else if (index > 0) {
                nextChars[index - 1] = '';
                commitChars(nextChars, index - 1);
            }
            return;
        }

        if (e.key === 'ArrowLeft' && index > 0) {
            e.preventDefault();
            inputRefs.current[index - 1]?.focus();
            return;
        }

        if (e.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
            e.preventDefault();
            inputRefs.current[index + 1]?.focus();
            return;
        }

        // Block non-alphanumeric printable characters early
        if (
            e.key.length === 1 &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey &&
            !/^[A-Za-z0-9]$/.test(e.key)
        ) {
            e.preventDefault();
        }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pasted = sanitizeChars(e.clipboardData.getData('text'));
        if (!pasted) return;

        const nextChars = Array.from({ length: CODE_LENGTH }, (_, idx) => pasted[idx] ?? '');
        const nextFocus = Math.min(CODE_LENGTH - 1, pasted.length);
        commitChars(nextChars, nextFocus);
    };

    const renderGroup = (start: number, end: number) => (
        <div className="flex items-center gap-1.5 sm:gap-2">
            {Array.from({ length: end - start }, (_, offset) => {
                const idx = start + offset;
                return (
                    <input
                        key={idx}
                        id={`${idPrefix}-${idx}`}
                        ref={(el) => {
                            inputRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="text"
                        autoCapitalize="characters"
                        autoComplete="off"
                        spellCheck={false}
                        maxLength={CODE_LENGTH}
                        autoFocus={autoFocus && idx === 0}
                        disabled={disabled}
                        value={chars[idx]}
                        aria-label={`Passcode character ${idx + 1}`}
                        onChange={(e) => handleChange(idx, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(idx, e)}
                        onPaste={handlePaste}
                        onFocus={(e) => e.currentTarget.select()}
                        className="h-12 w-9 rounded-xl border-0 bg-background text-center font-mono text-lg font-extrabold uppercase text-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 sm:h-13 sm:w-11 sm:text-xl dark:bg-muted/60"
                    />
                );
            })}
        </div>
    );

    return (
        <div className="flex items-center justify-center gap-2 sm:gap-3" role="group" aria-label="8-character pass code">
            {renderGroup(0, 4)}
            <span aria-hidden="true" className="select-none font-mono text-lg font-bold text-muted-foreground">
                –
            </span>
            {renderGroup(4, 8)}
        </div>
    );
}
