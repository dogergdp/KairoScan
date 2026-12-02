import { useEffect, useState } from 'react';

export type CounterStyle = 'drum' | 'split-flap' | 'minimal' | 'bucket' | 'room';

const STORAGE_KEY = 'kairoscan_counter_style';
const SYNC_EVENT = 'kairoscan:counter-style-change';

const VALID_STYLES: CounterStyle[] = ['drum', 'split-flap', 'minimal', 'bucket', 'room'];

function readStoredStyle(): CounterStyle {
    if (typeof window === 'undefined') return 'drum';
    const raw = window.localStorage.getItem(STORAGE_KEY) as CounterStyle | null;
    return raw && VALID_STYLES.includes(raw) ? raw : 'drum';
}

export function useCounterStyle() {
    const [style, setStyleState] = useState<CounterStyle>(readStoredStyle);

    useEffect(() => {
        const handleSync = () => setStyleState(readStoredStyle());
        window.addEventListener(SYNC_EVENT, handleSync);
        window.addEventListener('storage', handleSync);
        return () => {
            window.removeEventListener(SYNC_EVENT, handleSync);
            window.removeEventListener('storage', handleSync);
        };
    }, []);

    const setStyle = (next: CounterStyle) => {
        setStyleState(next);
        if (typeof window !== 'undefined') {
            window.localStorage.setItem(STORAGE_KEY, next);
            window.dispatchEvent(new Event(SYNC_EVENT));
        }
    };

    return { style, setStyle };
}
