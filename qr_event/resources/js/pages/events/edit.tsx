import { Head, Link, router } from '@inertiajs/react';
import {
    ClipboardCheck,
    CreditCard,
    Info,
    KeyRound,
    Lock,
    QrCode,
    Ticket,
    Trash2,
    UserPlus,
} from 'lucide-react';
import React, { useState } from 'react';
import AppLayout from '@/layouts/app-layout';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { BreadcrumbItem } from '@/types';
import { optimizeBannerImage } from '@/utils/imageUpload';
import {
    CHECKIN_METHODS,
    CheckinMethodInfoModal,
    type CheckinMode,
} from './components/CheckinModePicker';

type EventData = {
    id: number;
    name: string;
    date: string | null;
    start_time: string | null;
    end_time: string | null;
    description: string | null;
    location: string | null;
    banner_image: string | null;
    banner_url?: string;
    is_finished?: boolean;
    is_ongoing?: boolean;
    is_paid?: boolean;
    allow_self_registration?: boolean;
    checkin_mode?: CheckinMode;
};

type EventStatus = 'upcoming' | 'ongoing' | 'finished';

export default function EditEvent({ event }: { event: EventData }) {
    const defaultBanner = '/images/default-event.svg';
    const initialStatus: EventStatus = event.is_finished
        ? 'finished'
        : event.is_ongoing
          ? 'ongoing'
          : 'upcoming';

    const [data, setData] = useState({
        name: event.name,
        date: event.date ?? '',
        start_time: event.start_time ?? '',
        end_time: event.end_time ?? '',
        description: event.description ?? '',
        location: event.location ?? '',
        status: initialStatus,
        is_paid: event.is_paid ?? false,
        allow_self_registration: event.allow_self_registration ?? true,
        checkin_mode: (event.checkin_mode ?? 'qr_ticket') as CheckinMode,
    });
    const [bannerImage, setBannerImage] = useState<File | null>(null);
    const [preview, setPreview] = useState<string>('');
    const [processing, setProcessing] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [checkinInfoOpen, setCheckinInfoOpen] = useState(false);
    const [errors, setErrors] = useState<any>({});

    const lockedCheckinMode: CheckinMode = event.checkin_mode ?? 'qr_ticket';
    const lockedCheckinMethod = CHECKIN_METHODS[lockedCheckinMode] ?? CHECKIN_METHODS.qr_ticket;
    const CheckinIcon =
        lockedCheckinMode === 'qr_ticket'
            ? QrCode
            : lockedCheckinMode === 'code_checkin'
              ? KeyRound
              : ClipboardCheck;

    const capitalizeFirst = (value: string) =>
        value ? value.charAt(0).toUpperCase() + value.slice(1) : value;

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Events', href: '/events' },
        { title: event.name, href: `/events/${event.id}` },
        { title: 'Edit', href: `/events/${event.id}/edit` },
    ];

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const optimized = await optimizeBannerImage(file);
        setBannerImage(optimized);
        const reader = new FileReader();
        reader.onloadend = () => setPreview(reader.result as string);
        reader.readAsDataURL(optimized);
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setProcessing(true);
        setErrors({});

        const formData = new FormData();
        formData.append('_method', 'PUT');
        formData.append('name', data.name);
        formData.append('date', data.date);
        formData.append('start_time', data.start_time);
        formData.append('end_time', data.end_time);
        formData.append('description', data.description);
        formData.append('location', data.location);
        formData.append('is_paid', data.is_paid ? '1' : '0');
        formData.append('allow_self_registration', data.allow_self_registration ? '1' : '0');
        formData.append('is_finished', data.status === 'finished' ? '1' : '0');
        formData.append('is_ongoing', data.status === 'ongoing' ? '1' : '0');

        if (bannerImage) {
            formData.append('banner_image', bannerImage);
        }

        router.post(`/events/${event.id}`, formData, {
            forceFormData: true,
            onSuccess: () => setProcessing(false),
            onError: (err: any) => {
                setErrors(err);
                setProcessing(false);
            },
        });
    };

    const handleConfirmDelete = () => {
        setDeleting(true);
        router.delete(`/events/${event.id}`, {
            onFinish: () => {
                setDeleting(false);
                setDeleteModalOpen(false);
            },
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${event.name}`} />

            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-8">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        Edit Event
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Update event details, admission settings, and check-in method.
                    </p>
                </div>

                {errors.status && (
                    <div className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
                        {errors.status}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Event Name */}
                    <div className="grid gap-2">
                        <Label htmlFor="name">Event Name</Label>
                        <Input
                            id="name"
                            name="name"
                            maxLength={128}
                            value={data.name}
                            onChange={handleInputChange}
                            onBlur={() =>
                                setData((prev) => ({
                                    ...prev,
                                    name: capitalizeFirst(prev.name.trim()),
                                }))
                            }
                            required
                            className="border-0 bg-muted/60 shadow-none"
                        />
                        <div className="flex justify-between">
                            <InputError message={errors.name} />
                            <span className="text-xs text-muted-foreground">{data.name.length}/128</span>
                        </div>
                    </div>

                    {/* Location (below Event Name) */}
                    <div className="grid gap-2">
                        <Label htmlFor="location">Location (Optional)</Label>
                        <Input
                            id="location"
                            name="location"
                            value={data.location}
                            onChange={handleInputChange}
                            placeholder="Main Hall"
                            className="border-0 bg-muted/60 shadow-none"
                        />
                        <InputError message={errors.location} />
                    </div>

                    {/* Compact Optional Date & Time Row */}
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-start gap-4">
                            <div className="grid gap-2">
                                <Label htmlFor="date">Date</Label>
                                <Input
                                    id="date"
                                    type="date"
                                    name="date"
                                    value={data.date}
                                    onChange={handleInputChange}
                                    className="w-44 border-0 bg-muted/60 shadow-none"
                                />
                                <InputError message={errors.date} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="start_time">Start Time</Label>
                                <Input
                                    id="start_time"
                                    type="time"
                                    name="start_time"
                                    value={data.start_time}
                                    onChange={handleInputChange}
                                    className="w-36 border-0 bg-muted/60 shadow-none"
                                />
                                <InputError message={errors.start_time} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="end_time">End Time</Label>
                                <Input
                                    id="end_time"
                                    type="time"
                                    name="end_time"
                                    value={data.end_time}
                                    onChange={handleInputChange}
                                    className="w-36 border-0 bg-muted/60 shadow-none"
                                />
                                <InputError message={errors.end_time} />
                            </div>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Optional — leave blank if the schedule is still to be announced.
                        </p>
                    </div>

                    {/* Description */}
                    <div className="grid gap-2">
                        <Label htmlFor="description">Description</Label>
                        <textarea
                            id="description"
                            name="description"
                            value={data.description}
                            onChange={handleInputChange}
                            placeholder="What is this event about?"
                            className="flex min-h-[96px] w-full rounded-md bg-muted/60 px-3 py-2 text-sm text-foreground transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                        <InputError message={errors.description} />
                    </div>

                    {/* Banner Image */}
                    <div className="grid gap-2">
                        <Label htmlFor="banner_image">Banner Image (Optional)</Label>
                        <input
                            id="banner_image"
                            type="file"
                            name="banner_image"
                            onChange={handleFileChange}
                            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                            className="w-fit max-w-full text-sm text-muted-foreground file:mr-3 file:rounded-full file:border-0 file:bg-primary file:px-4 file:py-2 file:text-xs file:font-semibold file:text-primary-foreground hover:file:bg-primary/90"
                        />
                        <InputError message={errors.banner_image} />
                        <p className="text-xs text-muted-foreground">
                            JPG, PNG, or WebP. Large images are automatically optimized. Leave empty to keep current image.
                        </p>
                        <div className="mt-2 max-w-md overflow-hidden rounded-xl bg-muted/40">
                            <img
                                src={preview || event.banner_url || (event.banner_image ? `/storage/${event.banner_image}` : defaultBanner)}
                                alt={event.name}
                                className="aspect-video w-full object-cover"
                            />
                        </div>
                    </div>

                    {/* Event Admission (Free vs Paid) */}
                    <div className="grid gap-2.5">
                        <Label>Admission</Label>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {[
                                {
                                    paid: false,
                                    title: 'Free Event',
                                    description: 'No payment tracking required — guests can check in right away.',
                                    Icon: Ticket,
                                },
                                {
                                    paid: true,
                                    title: 'Paid Event',
                                    description: 'Show payment status and require payment clearance before check-in.',
                                    Icon: CreditCard,
                                },
                            ].map(({ paid, title, description, Icon }) => {
                                const isSelected = data.is_paid === paid;
                                return (
                                    <div
                                        key={title}
                                        role="radio"
                                        aria-checked={isSelected}
                                        tabIndex={0}
                                        onClick={() => setData((prev) => ({ ...prev, is_paid: paid }))}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                setData((prev) => ({ ...prev, is_paid: paid }));
                                            }
                                        }}
                                        className={`flex cursor-pointer flex-col gap-2 rounded-2xl p-4 text-left transition ${
                                            isSelected
                                                ? 'bg-primary text-primary-foreground'
                                                : 'bg-muted/60 text-foreground hover:bg-muted'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2.5">
                                                <span
                                                    aria-hidden="true"
                                                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition ${
                                                        isSelected
                                                            ? 'border-primary-foreground'
                                                            : 'border-muted-foreground/50'
                                                    }`}
                                                >
                                                    {isSelected && (
                                                        <span className="h-2 w-2 rounded-full bg-primary-foreground" />
                                                    )}
                                                </span>
                                                <span
                                                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                                                        isSelected
                                                            ? 'bg-primary-foreground/15 text-primary-foreground'
                                                            : 'bg-background text-foreground'
                                                    }`}
                                                >
                                                    <Icon className="h-4 w-4" />
                                                </span>
                                                <p
                                                    className={`text-sm font-semibold ${
                                                        isSelected ? 'text-primary-foreground' : 'text-foreground'
                                                    }`}
                                                >
                                                    {title}
                                                </p>
                                            </div>
                                        </div>
                                        <p
                                            className={`text-xs leading-relaxed ${
                                                isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'
                                            }`}
                                        >
                                            {description}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                        <InputError message={errors.is_paid} />
                    </div>

                    {/* Guest Registration (Open vs Admin-Only) */}
                    <div className="grid gap-2.5">
                        <Label>Guest Registration</Label>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {[
                                {
                                    allowSelf: true,
                                    title: 'Open Registration',
                                    description: 'Guests can register themselves via link or QR code to get a pass.',
                                    Icon: UserPlus,
                                },
                                {
                                    allowSelf: false,
                                    title: 'Admin-Only (Invite Only)',
                                    description: 'Only admins can add or import guests. Public registration is closed.',
                                    Icon: Lock,
                                },
                            ].map(({ allowSelf, title, description, Icon }) => {
                                const isSelected = data.allow_self_registration === allowSelf;
                                return (
                                    <div
                                        key={title}
                                        role="radio"
                                        aria-checked={isSelected}
                                        tabIndex={0}
                                        onClick={() =>
                                            setData((prev) => ({
                                                ...prev,
                                                allow_self_registration: allowSelf,
                                            }))
                                        }
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                setData((prev) => ({
                                                    ...prev,
                                                    allow_self_registration: allowSelf,
                                                }));
                                            }
                                        }}
                                        className={`flex cursor-pointer flex-col gap-2 rounded-2xl p-4 text-left transition ${
                                            isSelected
                                                ? 'bg-primary text-primary-foreground'
                                                : 'bg-muted/60 text-foreground hover:bg-muted'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <span
                                                aria-hidden="true"
                                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition ${
                                                    isSelected
                                                        ? 'border-primary-foreground'
                                                        : 'border-muted-foreground/50'
                                                }`}
                                            >
                                                {isSelected && (
                                                    <span className="h-2 w-2 rounded-full bg-primary-foreground" />
                                                )}
                                            </span>
                                            <span
                                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                                                    isSelected
                                                        ? 'bg-primary-foreground/15 text-primary-foreground'
                                                        : 'bg-background text-foreground'
                                                }`}
                                            >
                                                <Icon className="h-4 w-4" />
                                            </span>
                                            <p
                                                className={`text-sm font-semibold ${
                                                    isSelected ? 'text-primary-foreground' : 'text-foreground'
                                                }`}
                                            >
                                                {title}
                                            </p>
                                        </div>
                                        <p
                                            className={`text-xs leading-relaxed ${
                                                isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'
                                            }`}
                                        >
                                            {description}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                        <InputError message={errors.allow_self_registration} />
                    </div>

                    {/* Check-In Method (Locked After Event Creation) */}
                    <div className="grid gap-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Label>Check-In Method</Label>
                            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                                <Lock className="h-3 w-3" />
                                Locked after creation
                            </span>
                        </div>
                        <div className="flex items-start justify-between gap-3 rounded-2xl bg-muted/60 p-4">
                            <div className="flex items-start gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                    <CheckinIcon className="h-4 w-4" />
                                </span>
                                <div>
                                    <p className="text-sm font-semibold text-foreground">
                                        {lockedCheckinMethod.title}
                                    </p>
                                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                                        {lockedCheckinMethod.shortDescription}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCheckinInfoOpen(true)}
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-background px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted"
                            >
                                <Info className="h-3.5 w-3.5" />
                                How it works
                            </button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Check-in method cannot be changed once an event is created so issued passes and venue QR codes stay valid.
                        </p>
                        <InputError message={errors.checkin_mode} />
                    </div>

                    {/* Event Status Dropdown */}
                    <div className="grid gap-2">
                        <Label htmlFor="event_status">Event Status</Label>
                        <select
                            id="event_status"
                            name="status"
                            value={data.status}
                            onChange={(e) =>
                                setData((prev) => ({
                                    ...prev,
                                    status: e.target.value as EventStatus,
                                }))
                            }
                            className="flex h-10 w-56 rounded-lg border-0 bg-muted/60 px-3.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            <option value="upcoming">Upcoming</option>
                            <option value="ongoing">Ongoing</option>
                            <option value="finished">Finished</option>
                        </select>
                        <InputError message={errors.status} />
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
                        <button
                            type="button"
                            onClick={() => setDeleteModalOpen(true)}
                            className="inline-flex items-center gap-2 rounded-full bg-destructive px-5 py-2 text-sm font-medium text-destructive-foreground transition hover:bg-destructive/90"
                        >
                            <Trash2 className="h-4 w-4" />
                            Delete Event
                        </button>

                        <div className="flex flex-wrap gap-3">
                            <Link
                                href={`/events/${event.id}`}
                                className="inline-flex items-center rounded-full bg-muted px-5 py-2 text-sm font-medium text-foreground transition hover:bg-muted/80"
                            >
                                Cancel
                            </Link>
                            <Button type="submit" disabled={processing}>
                                {processing ? 'Saving...' : 'Save Changes'}
                            </Button>
                        </div>
                    </div>
                </form>
            </div>

            {/* Delete Event Confirmation Modal */}
            <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Delete Event</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete <strong className="text-foreground">{event.name}</strong>? This will permanently remove the event, its QR codes, and all issued passes.
                        </DialogDescription>
                    </DialogHeader>

                    <DialogFooter className="pt-2">
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={deleting}
                            onClick={() => setDeleteModalOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={deleting}
                            onClick={handleConfirmDelete}
                        >
                            {deleting ? 'Deleting...' : 'Delete Event'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <CheckinMethodInfoModal
                mode={checkinInfoOpen ? lockedCheckinMode : null}
                onClose={() => setCheckinInfoOpen(false)}
            />
        </AppLayout>
    );
}
