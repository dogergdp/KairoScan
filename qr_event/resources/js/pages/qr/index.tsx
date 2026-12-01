import { Head, Link, usePage, useForm, router } from '@inertiajs/react';
import { Copy, Eye, Power, Search, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
    DataTable,
    DataTableBody,
    DataTableCell,
    DataTableContainer,
    DataTableEmpty,
    DataTableHead,
    DataTableHeader,
    DataTableRow,
} from '@/components/ui/data-table';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface Event {
    id: number;
    name: string;
}

interface QRCode {
    id: number;
    name: string;
    purpose: 'pre-registration' | 'attendance';
    is_active: boolean;
    expires_at: string | null;
    token: string;
    created_at: string;
    is_valid: boolean;
    event: {
        id: number;
        name: string;
    };
}

type QRIndexProps = {
    qrCodes: QRCode[];
    events: Event[];
};

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'QR Codes',
        href: '/admin/qr-codes',
    },
];

export default function QRIndex() {
    const { qrCodes, events } = usePage().props as unknown as QRIndexProps;
    const [searchTerm, setSearchTerm] = useState('');
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
    const [qrType, setQrType] = useState<'static' | 'timed'>('static');
    const [qrPurpose, setQrPurpose] = useState<'pre-registration' | 'attendance'>('attendance');
    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        type: 'static' as 'static' | 'timed',
        purpose: 'attendance' as 'pre-registration' | 'attendance',
        is_dynamic: false,
        expires_at: '',
    });

    const filteredQRCodes = qrCodes.filter((qr) =>
        qr.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        qr.event.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleCreateQR = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedEventId) {
            toast.error('Please select an event');
            return;
        }
        post(`/events/${selectedEventId}/qr`, {
            onSuccess: () => {
                reset();
                setShowCreateModal(false);
                setSelectedEventId(null);
                toast.success('QR Code created successfully');
            },
            onError: () => {
                toast.error('Failed to create QR Code');
            }
        });
    };

    const closeModal = () => {
        setShowCreateModal(false);
        setSelectedEventId(null);
        reset();
    };

    const handleToggle = (qr: QRCode) => {
        const action = qr.is_active ? 'deactivated' : 'activated';
        router.put(`/events/qr/${qr.id}/toggle`, {}, {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(`QR code ${action}`);
            },
            onError: () => {
                toast.error('Failed to update QR code status');
            },
        });
    };

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        toast.success('Copied to clipboard');
    };

    const getStatusBadge = (qr: QRCode) => {
        if (!qr.is_active) {
            return (
                <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                    Inactive
                </span>
            );
        }
        return (
            <span className="inline-flex rounded-full bg-green-500/15 px-2.5 py-0.5 text-xs font-semibold text-green-700 dark:text-green-300">
                Active
            </span>
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Event QR Codes" />

            <div className="flex h-full flex-1 flex-col gap-5 overflow-x-auto px-6 py-6">
                <div className="rounded-2xl bg-muted/40 p-5 dark:bg-card">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-foreground">
                                Event QR Codes
                            </h1>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Manage guest registration and attendance check-in QR codes across events.
                            </p>
                        </div>
                    </div>

                    {/* Search Bar */}
                    <div className="relative mt-4">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                            type="text"
                            placeholder="Search by QR code name or event..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="h-10 w-full rounded-full border-0 bg-background pl-10 pr-4 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-muted/60"
                        />
                    </div>
                </div>

                {/* QR Codes Table */}
                <DataTableContainer>
                    <DataTable>
                        <DataTableHeader>
                            <tr>
                                <DataTableHead>Event</DataTableHead>
                                <DataTableHead>Purpose</DataTableHead>
                                <DataTableHead>Status</DataTableHead>
                                <DataTableHead>Expires At</DataTableHead>
                                <DataTableHead>Token</DataTableHead>
                                <DataTableHead>Created</DataTableHead>
                                <DataTableHead className="text-right">Actions</DataTableHead>
                            </tr>
                        </DataTableHeader>
                        <DataTableBody>
                            {filteredQRCodes.map((qr) => (
                                <DataTableRow key={qr.id}>
                                    <DataTableCell className="font-medium text-foreground">
                                        <Link
                                            href={`/events/${qr.event.id}`}
                                            className="font-semibold text-foreground hover:text-primary hover:underline"
                                        >
                                            {qr.event.name}
                                        </Link>
                                    </DataTableCell>
                                    <DataTableCell className="capitalize text-muted-foreground">
                                        {qr.purpose.replace('-', ' ')}
                                    </DataTableCell>
                                    <DataTableCell>{getStatusBadge(qr)}</DataTableCell>
                                    <DataTableCell className="text-muted-foreground">
                                        {qr.expires_at
                                            ? new Date(qr.expires_at).toLocaleDateString('en-US', {
                                                  year: 'numeric',
                                                  month: 'short',
                                                  day: 'numeric',
                                                  hour: '2-digit',
                                                  minute: '2-digit',
                                              })
                                            : 'Never'}
                                    </DataTableCell>
                                    <DataTableCell>
                                        <code className="rounded-full bg-background px-2.5 py-0.5 font-mono text-xs text-foreground dark:bg-muted/60">
                                            {qr.token.substring(0, 8)}...
                                        </code>
                                    </DataTableCell>
                                    <DataTableCell className="text-muted-foreground">
                                        {new Date(qr.created_at).toLocaleDateString('en-US', {
                                            year: 'numeric',
                                            month: 'short',
                                            day: 'numeric',
                                        })}
                                    </DataTableCell>
                                    <DataTableCell className="text-right">
                                        <div className="flex justify-end gap-1.5 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
                                            <Link
                                                href={`/admin/qr/${qr.id}/view`}
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-foreground transition hover:bg-muted"
                                                title="View QR Code"
                                            >
                                                <Eye className="h-4 w-4" />
                                            </Link>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    copyToClipboard(
                                                        `${window.location.origin}/qr/${qr.token}`,
                                                    )
                                                }
                                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-foreground transition hover:bg-muted"
                                                title="Copy URL"
                                            >
                                                <Copy className="h-4 w-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleToggle(qr)}
                                                className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-muted ${
                                                    qr.is_active
                                                        ? 'text-destructive'
                                                        : 'text-green-600 dark:text-green-400'
                                                }`}
                                                title={qr.is_active ? 'Deactivate QR code' : 'Activate QR code'}
                                            >
                                                <Power className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </DataTableCell>
                                </DataTableRow>
                            ))}
                        </DataTableBody>
                    </DataTable>
                    {filteredQRCodes.length === 0 && (
                        <DataTableEmpty>
                            {qrCodes.length === 0
                                ? 'No QR codes created yet.'
                                : 'No QR codes match your search.'}
                        </DataTableEmpty>
                    )}
                </DataTableContainer>

                <p className="text-xs text-muted-foreground">
                    Showing {filteredQRCodes.length} of {qrCodes.length} QR codes
                </p>

                {/* Create QR Modal */}
                {showCreateModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
                        <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-card text-card-foreground shadow-2xl">
                            <div className="sticky top-0 flex items-center justify-between bg-card p-6">
                                <h2 className="text-xl font-semibold text-foreground">Create New QR Code</h2>
                                <button
                                    onClick={closeModal}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-muted text-muted-foreground transition hover:text-foreground"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                            <form onSubmit={handleCreateQR} className="p-6 space-y-4">
                                <div>
                                    <label htmlFor="event" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Event
                                    </label>
                                    <select
                                        id="event"
                                        value={selectedEventId || ''}
                                        onChange={(e) => setSelectedEventId(Number(e.target.value))}
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="">Select an event...</option>
                                        {events.map((event) => (
                                            <option key={event.id} value={event.id}>
                                                {event.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        QR Code Name
                                    </label>
                                    <input
                                        id="name"
                                        type="text"
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        placeholder="e.g., Entry Gate, VIP Section"
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    {errors.name && (
                                        <p className="text-red-500 text-sm mt-1">{errors.name}</p>
                                    )}
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="type" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                            QR Type
                                        </label>
                                        <select
                                            id="type"
                                            value={qrType}
                                            onChange={(e) => {
                                                setQrType(e.target.value as 'static' | 'timed');
                                                setData('type', e.target.value as 'static' | 'timed');
                                            }}
                                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        >
                                            <option value="static">Static (No Expiration)</option>
                                            <option value="timed">Timed (Set Expiration)</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label htmlFor="purpose" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                            QR Purpose
                                        </label>
                                        <select
                                            id="purpose"
                                            value={qrPurpose}
                                            onChange={(e) => {
                                                setQrPurpose(e.target.value as 'pre-registration' | 'attendance');
                                                setData('purpose', e.target.value as 'pre-registration' | 'attendance');
                                            }}
                                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        >
                                            <option value="pre-registration">Pre-Registration (Social Media)</option>
                                            <option value="attendance">Attendance (Check-in)</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3">
                                    <input
                                        id="is_dynamic"
                                        type="checkbox"
                                        checked={data.is_dynamic}
                                        onChange={(e) => setData('is_dynamic', e.target.checked)}
                                        className="w-4 h-4 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 accent-blue-600"
                                    />
                                    <label htmlFor="is_dynamic" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                        Enable Dynamic QR (Time-rotating code)
                                    </label>
                                </div>

                                {qrType === 'timed' && (
                                    <div>
                                        <label htmlFor="expires_at" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                            Expires At
                                        </label>
                                        <input
                                            id="expires_at"
                                            type="datetime-local"
                                            value={data.expires_at}
                                            onChange={(e) => setData('expires_at', e.target.value)}
                                            required={qrType === 'timed'}
                                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                        {errors.expires_at && (
                                            <p className="text-red-500 text-sm mt-1">{errors.expires_at}</p>
                                        )}
                                    </div>
                                )}

                                <div className="flex gap-2 pt-4 border-t border-gray-200 dark:border-gray-700">
                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="flex-1 px-5 py-2 bg-blue-600 dark:bg-blue-500 text-white rounded-full hover:bg-blue-700 dark:hover:bg-blue-600 disabled:bg-gray-400 dark:disabled:bg-gray-600 transition font-medium"
                                    >
                                        {processing ? 'Creating...' : 'Create QR Code'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={closeModal}
                                        className="flex-1 px-5 py-2 bg-gray-300 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-full hover:bg-gray-400 dark:hover:bg-gray-600 transition font-medium"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
