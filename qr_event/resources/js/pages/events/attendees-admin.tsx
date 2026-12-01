import { Head, router, usePage } from '@inertiajs/react';
import { UserPlus } from 'lucide-react';
import {
    DataTable,
    DataTableBody,
    DataTableContainer,
    DataTableEmpty,
} from '@/components/ui/data-table';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import AddAttendeeManualModal from './modals/add-attendee-manual-modal';
import UpdatePaymentModal from './modals/update-payment-modal';
import ImportFamiliesCsvModal from './modals/import-families-csv-modal';
import UpdateAttendanceModal from './modals/update-attendance-modal';
import { useFilters } from './hooks/useFilters';
import { useAttendeeModals } from './hooks/useAttendeeModals';
import { useAttendanceSocket } from './hooks/useAttendanceSocket';
import { AttendanceService, PaymentService } from './services/AttendeeService';
import type { Attendee, EventShowProps } from './types';
import { ActionHeader } from './components/ActionHeader';
import { FilterControls } from './components/FilterControls';
import { AttendeeTableHeader } from './components/AttendeeTableHeader';
import { AttendeeTableRow } from './components/AttendeeTableRow';
import { Pagination } from './components/Pagination';

export default function EventAttendeesAdmin() {
    const {
        event,
        attendees,
        filters,
        userCapabilities,
        reportEvents = [],
    } = usePage<any>().props as EventShowProps;

    useAttendanceSocket(event.id);

    const { attendeesUrl, activeAdminTab, paidFilter, walkInFilter, searchValue } = useFilters({
        filters,
        eventId: event.id,
    });

    const {
        paymentModalAttendee,
        paymentIsPaid,
        paymentAmount,
        paymentType,
        paymentRemarks,
        setPaymentIsPaid,
        setPaymentAmount,
        setPaymentType,
        setPaymentRemarks,
        openPaymentModal,
        closePaymentModal,
        attendanceModalAttendee,
        newAttendanceStatus,
        savingAttendance,
        setSavingAttendance,
        setNewAttendanceStatus,
        openAttendanceModal,
        closeAttendanceModal,
        addAttendeeModalOpen,
        setAddAttendeeModalOpen,
        addWalkInModalOpen,
        setAddWalkInModalOpen,
        importGuestsModalOpen,
        setImportGuestsModalOpen,
    } = useAttendeeModals();

    const applyFilters = (newFilters: Record<string, any>) => {
        const params = new URLSearchParams({
            status: newFilters.status ?? activeAdminTab,
            paid: newFilters.paid ?? paidFilter,
            walk_in: newFilters.walk_in ?? walkInFilter,
            search: newFilters.search ?? searchValue,
        });

        router.visit(`${attendeesUrl}?${params.toString()}`, {
            preserveScroll: true,
        });
    };

    const saveAttendanceStatus = () => {
        if (!attendanceModalAttendee) return;

        setSavingAttendance(true);
        AttendanceService.updateAttendance(
            event.id,
            attendanceModalAttendee.id,
            { is_attended: newAttendanceStatus },
            {
                onSuccess: () => {
                    setSavingAttendance(false);
                    closeAttendanceModal();
                },
                onError: () => setSavingAttendance(false),
            },
        );
    };

    const savePaymentDetails = () => {
        if (!paymentModalAttendee) return;

        const validation = PaymentService.validateAmount(paymentAmount);
        if (!validation.valid) {
            window.alert(validation.error);
            return;
        }

        PaymentService.updatePayment(
            paymentModalAttendee.id,
            {
                is_paid: paymentIsPaid,
                amount_paid: paymentIsPaid ? Number(paymentAmount) : null,
                payment_type: paymentType || null,
                payment_remarks: paymentRemarks || null,
            },
            {
                onSuccess: closePaymentModal,
            },
        );
    };

    const allAttendees = Array.isArray(attendees?.data) ? attendees.data : [];

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Events', href: '/events' },
        { title: event.name, href: attendeesUrl },
    ];

    const userCanAddAttendees =
        (userCapabilities?.canManageAttendees ?? false) || (userCapabilities?.canMarkAttendance ?? false);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${event.name} Tickets`} />

            <div className="flex h-full flex-1 flex-col gap-6 overflow-x-auto rounded-xl p-4">
                <div className="rounded-2xl bg-muted/40 dark:bg-card p-6">
                    <ActionHeader
                        eventId={event.id}
                        eventName={event.name}
                        attendeesUrl={attendeesUrl}
                        userCanManagePayments={userCapabilities?.canManagePayments ?? false}
                        reportEvents={reportEvents as any}
                        onImportGuestsClick={() => setImportGuestsModalOpen(true)}
                    />

                    {/* Tabs */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-full bg-muted/60 p-1.5 dark:bg-card">
                        <div className="flex flex-wrap gap-1.5">
                            <button
                                type="button"
                                onClick={() => applyFilters({ status: 'rsvp' })}
                                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                                    activeAdminTab === 'rsvp'
                                        ? 'bg-primary text-primary-foreground'
                                        : 'bg-transparent text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                Pending Passes
                            </button>

                            <button
                                type="button"
                                onClick={() => applyFilters({ status: 'attendance' })}
                                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                                    activeAdminTab === 'attendance'
                                        ? 'bg-primary text-primary-foreground'
                                        : 'bg-transparent text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                Checked In
                            </button>
                        </div>

                        {userCanAddAttendees && (
                            <button
                                type="button"
                                onClick={() => setAddAttendeeModalOpen(true)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
                            >
                                <UserPlus className="h-4 w-4" />
                                Add Guest
                            </button>
                        )}
                    </div>

                    {/* Search + Filters */}
                    <div className="mt-6 rounded-2xl bg-muted/40 p-4 dark:bg-card">
                        <form
                            method="get"
                            action={attendeesUrl}
                            className="flex flex-wrap gap-2"
                            onSubmit={(e) => {
                                e.preventDefault();
                                const searchInput = e.currentTarget.querySelector('input[name="search"]') as HTMLInputElement;
                                applyFilters({ search: searchInput?.value || '' });
                            }}
                        >
                            <input
                                type="text"
                                name="search"
                                defaultValue={searchValue}
                                placeholder="Search by pass code, name, contact number, or email"
                                className="h-10 w-full rounded-lg border-0 bg-background px-3.5 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring md:flex-1 dark:bg-muted/60"
                            />
                            <button
                                type="submit"
                                className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
                            >
                                Search
                            </button>
                        </form>
                        <div className="mt-4">
                            <FilterControls
                                isPaidEvent={Boolean(event.is_paid)}
                                paidFilter={paidFilter}
                                walkInFilter={walkInFilter}
                                onPaidChange={(v) => applyFilters({ paid: v })}
                                onWalkInChange={(v) => applyFilters({ walk_in: v })}
                                onResetFilters={() => applyFilters({ paid: 'all', walk_in: 'all', search: '' })}
                            />
                        </div>
                    </div>

                    {/* Ticket Table */}
                    <DataTableContainer className="mt-4">
                        <DataTable>
                            <AttendeeTableHeader
                                activeAdminTab={activeAdminTab}
                                isPaidEvent={Boolean(event.is_paid)}
                            />
                            <DataTableBody>
                                {allAttendees.map((attendee: Attendee) => (
                                    <AttendeeTableRow
                                        key={`ticket-${attendee.id}`}
                                        attendee={attendee}
                                        activeAdminTab={activeAdminTab}
                                        isPaidEvent={Boolean(event.is_paid)}
                                        userCanMarkAttendance={userCapabilities?.canMarkAttendance ?? false}
                                        userCanManagePayments={userCapabilities?.canManagePayments ?? false}
                                        onOpenPaymentModal={openPaymentModal}
                                        onOpenAttendanceModal={openAttendanceModal}
                                    />
                                ))}
                            </DataTableBody>
                        </DataTable>
                        {attendees && attendees.data.length === 0 && (
                            <DataTableEmpty>
                                No passes found for this filter selection.
                            </DataTableEmpty>
                        )}
                    </DataTableContainer>

                    {attendees && attendees.data.length > 0 && (
                        <Pagination
                            from={attendees.from ?? 0}
                            to={attendees.to ?? 0}
                            total={attendees.total}
                            links={attendees.links}
                        />
                    )}
                </div>

                <ImportFamiliesCsvModal
                    open={importGuestsModalOpen}
                    event={event}
                    attendeesUrl={attendeesUrl}
                    onClose={() => setImportGuestsModalOpen(false)}
                />

                <AddAttendeeManualModal
                    open={addAttendeeModalOpen}
                    event={event}
                    redirectTo={`${attendeesUrl}?status=${activeAdminTab}`}
                    onClose={() => setAddAttendeeModalOpen(false)}
                />

                <UpdatePaymentModal
                    open={!!paymentModalAttendee}
                    attendee={paymentModalAttendee}
                    paymentIsPaid={paymentIsPaid}
                    paymentAmount={paymentAmount}
                    paymentType={paymentType}
                    paymentRemarks={paymentRemarks}
                    onClose={closePaymentModal}
                    onTogglePaid={() => setPaymentIsPaid((prev) => !prev)}
                    onPaymentAmountChange={setPaymentAmount}
                    onPaymentTypeChange={setPaymentType}
                    onPaymentRemarksChange={setPaymentRemarks}
                    onSave={savePaymentDetails}
                />

                <UpdateAttendanceModal
                    open={!!attendanceModalAttendee}
                    attendee={attendanceModalAttendee}
                    isPaidEvent={Boolean(event.is_paid)}
                    canOverrideUnpaid={Boolean(
                        userCapabilities?.canOverrideUnpaidCheckIn ||
                            userCapabilities?.canManagePayments ||
                            userCapabilities?.isSuperAdmin,
                    )}
                    newAttendanceStatus={newAttendanceStatus}
                    savingAttendance={savingAttendance}
                    onClose={closeAttendanceModal}
                    onAttendanceStatusChange={setNewAttendanceStatus}
                    onSave={saveAttendanceStatus}
                />
            </div>
        </AppLayout>
    );
}
