import { Head, Link, usePage } from '@inertiajs/react';
import { ScanLine } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { dashboard } from '@/routes';
import { useDashboardSocket } from './hooks/useDashboardSocket';
import AdminView from './partials/AdminView';
import type { DashboardProps } from './types';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: dashboard().url,
    },
];

export default function Dashboard() {
    const props = usePage().props as DashboardProps;
    const { auth, isAdmin } = props;

    useDashboardSocket(!!isAdmin);

    const displayName = auth?.user
        ? [auth.user.first_name, auth.user.last_name].filter(Boolean).join(' ') || auth.user.email
        : null;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Dashboard" />

            <div className="flex h-full flex-1 flex-col gap-4 overflow-x-auto rounded-xl bg-muted/40 dark:bg-muted/20 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-extrabold text-foreground">
                            Welcome{displayName ? `, ${displayName}` : ''}!
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Overview of events, digital passes, and real-time check-ins.
                        </p>
                    </div>
                    <Link
                        href="/admin/scanner"
                        className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
                    >
                        <ScanLine className="h-4 w-4" />
                        Open QR Ticket Scanner
                    </Link>
                </div>

                <AdminView {...props} />
            </div>
        </AppLayout>
    );
}
