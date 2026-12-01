import { Head, router, usePage } from '@inertiajs/react';
import { Clock, Download, RotateCcw, Search, Shield } from 'lucide-react';
import { useState } from 'react';
import {
    DataTable,
    DataTableBody,
    DataTableCell,
    DataTableContainer,
    DataTableHead,
    DataTableHeader,
    DataTableRow,
} from '@/components/ui/data-table';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Activity Logs', href: '/admin/logs' },
];

type LogItem = {
    id: number;
    action: string;
    target_type: string | null;
    target_id: number | null;
    description: string | null;
    ip_address?: string | null;
    user: string;
    created_at: string;
};

type LogsPageProps = {
    logs: {
        data: LogItem[];
        links: Array<{
            url: string | null;
            label: string;
            active: boolean;
        }>;
        total: number;
        from: number | null;
        to: number | null;
    };
    availableActions?: string[];
    retentionDays?: number;
    filters?: {
        search: string;
        action: string;
        days: string;
    };
};

const formatActionLabel = (action: string) =>
    action
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (char) => char.toUpperCase());

export default function LogsPage() {
    const {
        logs,
        availableActions = [],
        retentionDays = 90,
        filters = { search: '', action: 'all', days: 'all' },
    } = usePage().props as unknown as LogsPageProps;

    const [search, setSearch] = useState(filters.search ?? '');

    const applyFilters = (next: Partial<{ search: string; action: string; days: string }>) => {
        const merged = {
            search: next.search ?? search,
            action: next.action ?? filters.action ?? 'all',
            days: next.days ?? filters.days ?? 'all',
        };

        const params = new URLSearchParams();
        if (merged.search.trim()) params.set('search', merged.search.trim());
        if (merged.action && merged.action !== 'all') params.set('action', merged.action);
        if (merged.days && merged.days !== 'all') params.set('days', merged.days);

        const query = params.toString();
        router.visit(query ? `/admin/logs?${query}` : '/admin/logs', {
            preserveScroll: true,
        });
    };

    const exportHref = (() => {
        const params = new URLSearchParams();
        if (filters.search) params.set('search', filters.search);
        if (filters.action && filters.action !== 'all') params.set('action', filters.action);
        if (filters.days && filters.days !== 'all') params.set('days', filters.days);
        const query = params.toString();
        return query ? `/admin/reports/export/logs?${query}` : '/admin/reports/export/logs';
    })();

    const hasActiveFilters =
        Boolean(filters.search) ||
        (filters.action && filters.action !== 'all') ||
        (filters.days && filters.days !== 'all');

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Activity Logs" />

            <div className="flex h-full flex-1 flex-col gap-5 overflow-x-auto px-6 py-6">
                {/* Header */}
                <div className="rounded-2xl bg-muted/40 p-5 dark:bg-card">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <div className="flex flex-wrap items-center gap-2.5">
                                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                                    Activity Logs
                                </h1>
                                {retentionDays > 0 && (
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-background px-3 py-1 text-xs font-medium text-muted-foreground dark:bg-muted/60">
                                        <Clock className="h-3.5 w-3.5" />
                                        Auto-pruned after {retentionDays} days
                                    </span>
                                )}
                            </div>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Audit trail for admin actions, security events, and guest check-ins.
                            </p>
                        </div>

                        <a
                            href={exportHref}
                            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
                            download
                        >
                            <Download className="h-4 w-4" />
                            Export CSV
                        </a>
                    </div>

                    {/* Search & Filters */}
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilters({ search });
                            }}
                            className="flex min-w-[240px] flex-1 items-center gap-2"
                        >
                            <div className="relative flex-1">
                                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search actor, pass code, action, or description..."
                                    className="h-10 w-full rounded-full border-0 bg-background pl-10 pr-4 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-muted/60"
                                />
                            </div>
                            <button
                                type="submit"
                                className="rounded-full bg-background px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted dark:bg-muted/60"
                            >
                                Search
                            </button>
                        </form>

                        <select
                            aria-label="Filter by action"
                            value={filters.action ?? 'all'}
                            onChange={(e) => applyFilters({ action: e.target.value })}
                            className="h-10 rounded-full border-0 bg-background px-4 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-muted/60"
                        >
                            <option value="all">All Actions</option>
                            {availableActions.map((act) => (
                                <option key={act} value={act}>
                                    {formatActionLabel(act)}
                                </option>
                            ))}
                        </select>

                        <select
                            aria-label="Filter by time range"
                            value={filters.days ?? 'all'}
                            onChange={(e) => applyFilters({ days: e.target.value })}
                            className="h-10 rounded-full border-0 bg-background px-4 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-muted/60"
                        >
                            <option value="all">All Time</option>
                            <option value="7">Last 7 Days</option>
                            <option value="30">Last 30 Days</option>
                            <option value="90">Last 90 Days</option>
                        </select>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearch('');
                                    router.visit('/admin/logs', { preserveScroll: true });
                                }}
                                className="inline-flex items-center gap-1.5 rounded-full bg-background px-3.5 py-2 text-xs font-medium text-muted-foreground transition hover:text-foreground dark:bg-muted/60"
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Reset
                            </button>
                        )}
                    </div>
                </div>

                {/* Table */}
                {!logs || logs.data.length === 0 ? (
                    <div className="rounded-2xl bg-muted/40 p-8 text-center text-sm text-muted-foreground dark:bg-card">
                        <Shield className="mx-auto mb-2 h-8 w-8 opacity-40" />
                        No activity logs match your current filters.
                    </div>
                ) : (
                    <>
                        <DataTableContainer>
                            <DataTable>
                                <DataTableHeader>
                                    <tr>
                                        <DataTableHead>Time</DataTableHead>
                                        <DataTableHead>Actor</DataTableHead>
                                        <DataTableHead>Action</DataTableHead>
                                        <DataTableHead>Details</DataTableHead>
                                        <DataTableHead>Target</DataTableHead>
                                    </tr>
                                </DataTableHeader>
                                <DataTableBody>
                                    {logs.data.map((log) => (
                                        <DataTableRow key={log.id}>
                                            <DataTableCell className="whitespace-nowrap text-xs text-muted-foreground">
                                                {log.created_at}
                                            </DataTableCell>
                                            <DataTableCell className="whitespace-nowrap font-medium text-foreground">
                                                <div>{log.user}</div>
                                                {log.ip_address && (
                                                    <div className="font-mono text-[11px] font-normal text-muted-foreground">
                                                        {log.ip_address}
                                                    </div>
                                                )}
                                            </DataTableCell>
                                            <DataTableCell className="whitespace-nowrap">
                                                <span className="inline-flex rounded-full bg-background px-2.5 py-0.5 text-xs font-medium text-foreground dark:bg-muted/60">
                                                    {formatActionLabel(log.action)}
                                                </span>
                                            </DataTableCell>
                                            <DataTableCell className="text-foreground">
                                                {log.description ?? log.action}
                                            </DataTableCell>
                                            <DataTableCell className="whitespace-nowrap text-xs text-muted-foreground">
                                                {log.target_type ? `${log.target_type} #${log.target_id ?? '—'}` : '—'}
                                            </DataTableCell>
                                        </DataTableRow>
                                    ))}
                                </DataTableBody>
                            </DataTable>
                        </DataTableContainer>

                        {/* Pagination */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="text-sm text-muted-foreground">
                                Showing {logs.from ?? 0} to {logs.to ?? 0} of{' '}
                                <span className="font-semibold text-foreground">{logs.total}</span>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                {logs.links.map((link, index) => {
                                    const label = link.label
                                        .replace(/&laquo;/g, '«')
                                        .replace(/&raquo;/g, '»');

                                    if (!link.url) {
                                        return (
                                            <span
                                                key={`${link.label}-${index}`}
                                                className="cursor-not-allowed rounded-full bg-muted/40 px-3.5 py-1.5 text-xs font-medium text-muted-foreground opacity-50"
                                            >
                                                {label}
                                            </span>
                                        );
                                    }

                                    return (
                                        <button
                                            key={`${link.label}-${index}`}
                                            type="button"
                                            onClick={() =>
                                                router.visit(link.url as string, {
                                                    preserveScroll: true,
                                                })
                                            }
                                            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                                                link.active
                                                    ? 'bg-primary text-primary-foreground'
                                                    : 'bg-muted/60 text-foreground hover:bg-muted'
                                            }`}
                                        >
                                            {label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </AppLayout>
    );
}
