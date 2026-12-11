import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { ImportService } from '../services/ImportService';

interface ImportGuestsCsvModalProps {
    open: boolean;
    event: any;
    attendeesUrl: string;
    onClose: () => void;
}

export default function ImportFamiliesCsvModal({
    open,
    event,
    onClose,
}: ImportGuestsCsvModalProps) {
    const pageProps = usePage().props as {
        demoMode?: { enabled?: boolean; resetHours?: number };
    };
    const isDemoEnabled = Boolean(pageProps.demoMode?.enabled);

    const [file, setFile] = useState<File | null>(null);
    const [organizerConsentConfirmed, setOrganizerConsentConfirmed] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) {
            const validation = ImportService.validateCSVFile(selectedFile);
            if (!validation.valid) {
                setError(validation.error || 'Invalid file');
                return;
            }
            setFile(selectedFile);
            setError(null);
        }
    };

    const handleImport = () => {
        if (!file) {
            setError('Please select a file');
            return;
        }

        if (!organizerConsentConfirmed) {
            setError('Please confirm you have permission to upload these guests’ information.');
            return;
        }

        setIsImporting(true);
        ImportService.importGuestsCSV(event.id, file, {
            organizerConsentConfirmed,
            onSuccess: () => {
                setFile(null);
                setOrganizerConsentConfirmed(false);
                setError(null);
                setIsImporting(false);
                onClose();
            },
            onError: (errors: any) => {
                const fileError =
                    errors.file?.[0] ||
                    errors?.file ||
                    errors.organizer_consent_confirmed?.[0] ||
                    errors?.organizer_consent_confirmed ||
                    'Import failed. Please check your CSV file.';
                setError(Array.isArray(fileError) ? fileError.join(', ') : String(fileError));
                setIsImporting(false);
            },
        });
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(isOpen) => {
                if (!isOpen) onClose();
            }}
        >
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>Import Guests from CSV</DialogTitle>
                    <DialogDescription>
                        Upload a CSV file to issue individual event passes in bulk.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {isDemoEnabled && (
                        <div className="rounded-2xl bg-amber-500/15 px-4 py-3 text-xs leading-relaxed text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                            <strong className="font-semibold">Shared Demo Sandbox:</strong>{' '}
                            Do not upload real guest lists or real personal contact details. Imported rows are visible to other demo visitors until the next automatic reset.
                        </div>
                    )}
                    <div className="rounded-2xl bg-muted/50 p-4">
                        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            CSV Columns (header optional)
                        </h3>
                        <code className="block rounded-lg bg-background p-2.5 text-xs text-foreground">
                            first_name,last_name,contact_number,email[,is_paid][,amount_paid]
                        </code>
                        <ul className="mt-2.5 space-y-1 text-xs text-muted-foreground">
                            <li>• <span className="font-medium text-foreground">first_name</span> &amp; <span className="font-medium text-foreground">last_name</span>: Guest name (required)</li>
                            <li>• <span className="font-medium text-foreground">contact_number</span> &amp; <span className="font-medium text-foreground">email</span>: Optional guest contact details</li>
                            <li>• <span className="font-medium text-foreground">is_paid</span> &amp; <span className="font-medium text-foreground">amount_paid</span> (optional): e.g. yes, 200</li>
                        </ul>
                        <p className="mt-3 rounded-xl bg-background/80 p-2.5 text-xs text-muted-foreground">
                            <strong className="text-foreground">Tip:</strong> You can directly upload a CSV downloaded via <strong className="text-foreground">Export Guest List</strong> from another event. Each guest receives a brand-new pass code and encrypted QR for this event.
                        </p>
                    </div>

                    <div className="rounded-2xl bg-muted/50 p-6 text-center transition hover:bg-muted/70">
                        <input
                            type="file"
                            accept=".csv,.txt"
                            onChange={handleFileChange}
                            className="hidden"
                            id="csv-file"
                        />
                        <label htmlFor="csv-file" className="block cursor-pointer">
                            {file ? (
                                <>
                                    <p className="text-sm font-semibold text-foreground">{file.name}</p>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        {(file.size / 1024).toFixed(2)} KB
                                    </p>
                                </>
                            ) : (
                                <>
                                    <p className="text-sm font-semibold text-foreground">Click to select CSV file</p>
                                    <p className="mt-0.5 text-xs text-muted-foreground">Accepts .csv or .txt</p>
                                </>
                            )}
                        </label>
                    </div>

                    <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl bg-muted/40 p-3.5 text-xs text-muted-foreground">
                        <input
                            type="checkbox"
                            checked={organizerConsentConfirmed}
                            onChange={(e) => {
                                setOrganizerConsentConfirmed(e.target.checked);
                                if (e.target.checked) setError(null);
                            }}
                            className="mt-0.5 h-4 w-4 shrink-0"
                        />
                        <span>
                            I confirm that I have lawful permission / consent from the guests in this CSV to upload their personal details for event pass issuance and check-in.
                        </span>
                    </label>

                    {error && (
                        <div className="rounded-xl bg-destructive/10 p-3 text-xs font-medium text-destructive">
                            {error}
                        </div>
                    )}
                </div>

                <DialogFooter className="pt-2">
                    <Button type="button" variant="secondary" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        onClick={handleImport}
                        disabled={!file || !organizerConsentConfirmed || isImporting}
                    >
                        {isImporting ? 'Importing...' : 'Import Guests'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
