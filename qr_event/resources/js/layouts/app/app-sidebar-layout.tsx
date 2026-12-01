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
    const isScannerOnly = Boolean((page.props as { isScannerOnly?: boolean }).isScannerOnly);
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
