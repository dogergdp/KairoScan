import type { PropsWithChildren } from 'react';
import { BackButton } from '@/components/back-button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { home } from '@/routes';

export default function AuthCardLayout({
    children,
    title,
    description,
    onClose,
}: PropsWithChildren<{
    name?: string;
    title?: string;
    description?: string;
    onClose?: () => void;
}>) {
    return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-4 bg-background p-4 md:p-8">
            <div className="flex w-full max-w-md justify-start">
                <BackButton href="/" />
            </div>
            <div className="flex w-full max-w-md flex-col gap-6">
                <div className="relative w-full">
                    <Card className="relative rounded-3xl border-0 bg-muted/40 shadow-none dark:bg-card">
                        {onClose && (
                            <button
                                type="button"
                                onClick={onClose}
                                className="absolute right-4 top-4 text-2xl text-muted-foreground hover:text-foreground focus:outline-none"
                                aria-label="Close"
                            >
                                &times;
                            </button>
                        )}
                        <div className="flex w-full items-center justify-center gap-3 pt-8">
                            <img
                                src="/images/app-logo.svg"
                                alt="KairoScan Logo"
                                className="h-12 w-12 rounded-xl object-contain"
                            />
                            <span className="text-2xl font-bold tracking-tight text-foreground">
                                KairoScan
                            </span>
                        </div>
                        <CardHeader className="px-8 pt-6 pb-0 text-center">
                            <CardTitle className="text-xl">{title}</CardTitle>
                            <CardDescription>{description}</CardDescription>
                        </CardHeader>
                        <CardContent className="px-8 py-8">
                            {children}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
