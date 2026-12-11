import { usePage } from '@inertiajs/react';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { BackButton } from '@/components/back-button';
import type { AppLayoutProps } from '@/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    const page = usePage();
    const pageProps = page.props as {
        isScannerOnly?: boolean;
        demoMode?: { enabled?: boolean; resetHours?: number };
    };
    const isScannerOnly = Boolean(pageProps.isScannerOnly);
    const demoEnabled = Boolean(pageProps.demoMode?.enabled);
    const demoResetHours = pageProps.demoMode?.resetHours ?? 2;
    const isDashboard = page.url === '/dashboard' || page.url.startsWith('/dashboard?');
    const isScannerHome =
        isScannerOnly && (page.url === '/admin/scanner' || page.url.startsWith('/admin/scanner?'));

    const previousCrumb =
        breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2] : null;
    const backHref = previousCrumb
        ? typeof previousCrumb.href === 'string'
            ? previousCrumb.href
            : (previousCrumb.href as { url?: string })?.url
        : undefined;

    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent variant="sidebar" className="overflow-x-hidden">
                {demoEnabled && (
                    <div className="bg-amber-500/15 px-4 py-2 text-center text-xs font-medium text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                        Live Demo Mode &mdash; shared public sandbox visible to other visitors. Do not enter real personal or payment information; sample data resets every {demoResetHours}{' '}
                        {demoResetHours === 1 ? 'hour' : 'hours'}.
                    </div>
                )}
                <AppSidebarHeader breadcrumbs={breadcrumbs} />
                {!isDashboard && !isScannerHome && (
                    <div className="px-6 pt-4 md:px-6">
                        <BackButton href={backHref} />
                    </div>
                )}
                {children}
            </AppContent>
        </AppShell>
    );
}
