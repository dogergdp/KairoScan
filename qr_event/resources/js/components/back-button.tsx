import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

type BackButtonProps = {
    href?: string;
    label?: string;
    className?: string;
};

export function BackButton({ href, label = 'Back', className }: BackButtonProps) {
    const classes = cn(
        'inline-flex items-center gap-1.5 rounded-full bg-muted px-3.5 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted/80',
        className,
    );

    if (href) {
        return (
            <Link href={href} className={classes}>
                <ArrowLeft className="h-3.5 w-3.5" />
                {label}
            </Link>
        );
    }

    return (
        <button
            type="button"
            onClick={() => {
                if (window.history.length > 1) {
                    window.history.back();
                } else {
                    window.location.href = '/';
                }
            }}
            className={classes}
        >
            <ArrowLeft className="h-3.5 w-3.5" />
            {label}
        </button>
    );
}
