import { router } from '@inertiajs/react';

export const ImportService = {
    importGuestsCSV: (
        eventId: number,
        file: File,
        options: {
            organizerConsentConfirmed?: boolean;
            onSuccess?: () => void;
            onError?: (errors: any) => void;
        } = {},
    ) => {
        const formData = new FormData();
        formData.append('file', file);
        if (options.organizerConsentConfirmed) {
            formData.append('organizer_consent_confirmed', '1');
        }

        return router.post(
            `/events/${eventId}/attendees/import-guests`,
            formData as any,
            {
                preserveScroll: true,
                onSuccess: options.onSuccess,
                onError: options.onError,
            },
        );
    },

    validateCSVFile: (file: File): { valid: boolean; error?: string } => {
        if (!file.name.endsWith('.csv') && !file.type.includes('text')) {
            return {
                valid: false,
                error: 'Please select a CSV file',
            };
        }
        return { valid: true };
    },
};
