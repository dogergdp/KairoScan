import { router } from '@inertiajs/react';

interface UseFiltersProps {
    filters: any;
    eventId: number;
}

export const useFilters = ({ filters, eventId }: UseFiltersProps) => {
    const attendeesUrl = `/events/${eventId}/attendees`;
    const activeAdminTab = filters?.status === 'attendance' ? 'attendance' : 'rsvp';
    const paidFilter = filters?.paid ?? 'all';
    const walkInFilter = filters?.walk_in ?? 'all';
    const searchValue = filters?.search ?? '';

    const updateFilter = (newFilters: any) => {
        router.get(attendeesUrl, { ...(filters ?? {}), ...newFilters }, { preserveState: true, replace: true });
    };

    return {
        attendeesUrl,
        activeAdminTab,
        paidFilter,
        walkInFilter,
        searchValue,
        setActiveAdminTab: (tab: 'rsvp' | 'attendance') => updateFilter({ status: tab }),
        setPaidFilter: (filter: 'all' | 'yes' | 'no') => updateFilter({ paid: filter }),
        setWalkInFilter: (filter: 'all' | 'yes' | 'no') => updateFilter({ walk_in: filter }),
    };
};
