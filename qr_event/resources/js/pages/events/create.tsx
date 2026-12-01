import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    Calendar,
    Check,
    ClipboardCheck,
    Clock,
    CreditCard,
    Eye,
    ImagePlus,
    KeyRound,
    Lock,
    MapPin,
    QrCode,
    SlidersHorizontal,
    Ticket,
    Trash2,
    UserPlus,
} from 'lucide-react';
import React, { useState } from 'react';
import { DigitalPassCard } from '@/components/digital-pass-card';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { formatTime12Hour } from '@/utils/dateUtils';
import { optimizeBannerImage } from '@/utils/imageUpload';
import {
    CHECKIN_METHODS,
    CheckinModePicker,
    type CheckinMode,
} from './components/CheckinModePicker';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Events', href: '/events' },
    { title: 'Create Event', href: '/events/create' },
];

type WizardStep = 1 | 2 | 3;

const WIZARD_STEPS: Array<{
    step: WizardStep;
    label: string;
    subtitle: string;
}> = [
    { step: 1, label: 'Basic Details', subtitle: 'Name, schedule & venue' },
    { step: 2, label: 'Special Settings', subtitle: 'Admission, guests & check-in' },
    { step: 3, label: 'Banner & Preview', subtitle: 'Ticket & event previews' },
];

const DEFAULT_BANNER = '/images/default-event.svg';

export default function CreateEvent() {
    const today = new Date().toISOString().split('T')[0];
    const [currentStep, setCurrentStep] = useState<WizardStep>(1);
    const [previewTab, setPreviewTab] = useState<'ticket' | 'event'>('ticket');
    const [data, setData] = useState({
        name: '',
        date: '',
        start_time: '',
        end_time: '',
        description: '',
        location: '',
        is_paid: false,
        allow_self_registration: true,
        checkin_mode: 'qr_ticket' as CheckinMode,
    });
    const [bannerImage, setBannerImage] = useState<File | null>(null);
    const [preview, setPreview] = useState<string>('');
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const capitalizeFirst = (value: string) =>
        value ? value.charAt(0).toUpperCase() + value.slice(1) : value;

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const optimized = await optimizeBannerImage(file);
        setBannerImage(optimized);
        const reader = new FileReader();
        reader.onloadend = () => setPreview(reader.result as string);
        reader.readAsDataURL(optimized);
    };

    const clearBanner = () => {
        setBannerImage(null);
        setPreview('');
    };

    const handleInputChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
        const { name, value } = e.target;
        setData((prev) => ({ ...prev, [name]: value }));
        if (errors[name]) {
            setErrors((prev) => {
                const next = { ...prev };
                delete next[name];
                return next;
            });
        }
    };

    const validateStepOne = (): boolean => {
        const nextErrors: Record<string, string> = {};
        if (!data.name.trim()) {
            nextErrors.name = 'Please enter an event name before continuing.';
        }
        if (data.start_time && data.end_time && data.end_time <= data.start_time) {
            nextErrors.end_time = 'End time must be after start time.';
        }

        if (Object.keys(nextErrors).length > 0) {
            setErrors(nextErrors);
            return false;
        }

        setData((prev) => ({ ...prev, name: capitalizeFirst(prev.name.trim()) }));
        setErrors({});
        return true;
    };

    const goNext = () => {
        if (currentStep === 1) {
            if (!validateStepOne()) return;
            setCurrentStep(2);
            return;
        }
        if (currentStep === 2) {
            setCurrentStep(3);
        }
    };

    const goBack = () => {
        if (currentStep === 3) {
            setCurrentStep(2);
        } else if (currentStep === 2) {
            setCurrentStep(1);
        }
    };

    const jumpToStep = (target: WizardStep) => {
        if (target > 1 && currentStep === 1 && !validateStepOne()) {
            return;
        }
        setCurrentStep(target);
    };

    const submitEvent = () => {
        if (processing) return;

        if (!validateStepOne()) {
            setCurrentStep(1);
            return;
        }

        setProcessing(true);
        setErrors({});

        const formData = new FormData();
        formData.append('name', data.name.trim());
        if (data.date) formData.append('date', data.date);
        if (data.start_time) formData.append('start_time', data.start_time);
        if (data.end_time) formData.append('end_time', data.end_time);
        formData.append('description', data.description);
        if (data.location.trim()) formData.append('location', data.location.trim());
        formData.append('is_paid', data.is_paid ? '1' : '0');
        formData.append('allow_self_registration', data.allow_self_registration ? '1' : '0');
        formData.append('checkin_mode', data.checkin_mode);
        if (bannerImage) {
            formData.append('banner_image', bannerImage);
        }

        router.post('/events', formData, {
            forceFormData: true,
            onSuccess: () => {
                setProcessing(false);
            },
            onError: (serverErrors: Record<string, string>) => {
                setErrors(serverErrors);
                setProcessing(false);

                const step1Fields = ['name', 'location', 'date', 'start_time', 'end_time', 'description'];
                const step2Fields = ['is_paid', 'allow_self_registration', 'checkin_mode'];
                const errorKeys = Object.keys(serverErrors);

                if (errorKeys.some((k) => step1Fields.includes(k))) {
                    setCurrentStep(1);
                } else if (errorKeys.some((k) => step2Fields.includes(k))) {
                    setCurrentStep(2);
                }
            },
        });
    };

    const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (currentStep < 3) {
            goNext();
        }
    };

    const resolvedBanner = preview || DEFAULT_BANNER;
    const resolvedName = data.name.trim() || 'Untitled Event';
    const resolvedDate = data.date || 'To be announced';
    const resolvedTime = data.start_time
        ? `${formatTime12Hour(data.start_time)}${data.end_time ? ` – ${formatTime12Hour(data.end_time)}` : ''}`
        : 'To be announced';
    const resolvedLocation = data.location.trim() || 'To be announced';
    const activeCheckinMethod = CHECKIN_METHODS[data.checkin_mode];
    const CheckinIcon =
        data.checkin_mode === 'qr_ticket'
            ? QrCode
            : data.checkin_mode === 'code_checkin'
              ? KeyRound
              : ClipboardCheck;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Event" />

            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-6 py-8">
                {/* Header */}
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        Create Event
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Step {currentStep} of {WIZARD_STEPS.length} — {WIZARD_STEPS[currentStep - 1].subtitle}
                    </p>
                </div>

                {/* Step Indicator */}
                <nav
                    aria-label="Event creation progress"
                    className="grid grid-cols-1 gap-2 sm:grid-cols-3"
                >
                    {WIZARD_STEPS.map(({ step, label, subtitle }) => {
                        const isActive = currentStep === step;
                        const isCompleted = currentStep > step;

                        return (
                            <button
                                key={step}
                                type="button"
                                onClick={() => jumpToStep(step)}
                                className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-left transition ${
                                    isActive
                                        ? 'bg-primary text-primary-foreground'
                                        : isCompleted
                                          ? 'bg-muted/70 text-foreground hover:bg-muted'
                                          : 'bg-muted/40 text-muted-foreground hover:bg-muted/60 dark:bg-card'
                                }`}
                            >
                                <span
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                        isActive
                                            ? 'bg-primary-foreground/20 text-primary-foreground'
                                            : isCompleted
                                              ? 'bg-primary text-primary-foreground'
                                              : 'bg-background text-foreground'
                                    }`}
                                >
                                    {isCompleted ? <Check className="h-3.5 w-3.5" /> : step}
                                </span>
                                <div className="min-w-0">
                                    <p
                                        className={`truncate text-sm font-semibold ${
                                            isActive ? 'text-primary-foreground' : 'text-foreground'
                                        }`}
                                    >
                                        {label}
                                    </p>
                                    <p
                                        className={`truncate text-[11px] ${
                                            isActive
                                                ? 'text-primary-foreground/80'
                                                : 'text-muted-foreground'
                                        }`}
                                    >
                                        {subtitle}
                                    </p>
                                </div>
                            </button>
                        );
                    })}
                </nav>

                <form onSubmit={handleFormSubmit} className="space-y-6">
                    {/* STEP 1: BASIC DETAILS */}
                    {currentStep === 1 && (
                        <div className="space-y-6 rounded-3xl bg-muted/40 p-6 dark:bg-card">
                            <div>
                                <h2 className="text-lg font-semibold text-foreground">
                                    Basic Details
                                </h2>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    Start with the essentials. Date, time, location, and description can be updated later.
                                </p>
                            </div>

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
                                    autoFocus
                                    placeholder="Annual Summit 2026"
                                    className="border-0 bg-background shadow-none dark:bg-muted/60"
                                />
                                <div className="flex justify-between">
                                    <InputError message={errors.name} />
                                    <span className="text-xs text-muted-foreground">
                                        {data.name.length}/128
                                    </span>
                                </div>
                            </div>

                            {/* Location */}
                            <div className="grid gap-2">
                                <Label htmlFor="location">Location (Optional)</Label>
                                <Input
                                    id="location"
                                    name="location"
                                    value={data.location}
                                    onChange={handleInputChange}
                                    placeholder="Main Hall"
                                    className="border-0 bg-background shadow-none dark:bg-muted/60"
                                />
                                <InputError message={errors.location} />
                            </div>

                            {/* Optional Compact Date & Time Row */}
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
                                            min={today}
                                            className="w-44 border-0 bg-background shadow-none dark:bg-muted/60"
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
                                            className="w-36 border-0 bg-background shadow-none dark:bg-muted/60"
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
                                            className="w-36 border-0 bg-background shadow-none dark:bg-muted/60"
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
                                <Label htmlFor="description">Description (Optional)</Label>
                                <textarea
                                    id="description"
                                    name="description"
                                    value={data.description}
                                    onChange={handleInputChange}
                                    placeholder="What is this event about?"
                                    className="flex min-h-[104px] w-full rounded-xl border-0 bg-background px-3.5 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-muted/60"
                                />
                                <InputError message={errors.description} />
                            </div>
                        </div>
                    )}

                    {/* STEP 2: SPECIAL SETTINGS */}
                    {currentStep === 2 && (
                        <div className="space-y-6 rounded-3xl bg-muted/40 p-6 dark:bg-card">
                            <div className="flex items-start gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background text-foreground">
                                    <SlidersHorizontal className="h-4 w-4" />
                                </span>
                                <div>
                                    <h2 className="text-lg font-semibold text-foreground">
                                        Special Settings
                                    </h2>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        Configure admission pricing, guest registration access, and how attendance is checked in.
                                    </p>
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
                                            description:
                                                'No payment columns or unpaid warnings — guests can check in right away.',
                                            Icon: Ticket,
                                        },
                                        {
                                            paid: true,
                                            title: 'Paid Event',
                                            description:
                                                'Track payment status and block unpaid check-ins unless overridden by Admin.',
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
                                                onClick={() =>
                                                    setData((prev) => ({ ...prev, is_paid: paid }))
                                                }
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' || e.key === ' ') {
                                                        e.preventDefault();
                                                        setData((prev) => ({
                                                            ...prev,
                                                            is_paid: paid,
                                                        }));
                                                    }
                                                }}
                                                className={`flex cursor-pointer flex-col gap-2 rounded-2xl p-4 text-left transition ${
                                                    isSelected
                                                        ? 'bg-primary text-primary-foreground'
                                                        : 'bg-background/80 text-foreground hover:bg-background dark:bg-muted/60 dark:hover:bg-muted'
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
                                                                : 'bg-muted text-foreground'
                                                        }`}
                                                    >
                                                        <Icon className="h-4 w-4" />
                                                    </span>
                                                    <p
                                                        className={`text-sm font-semibold ${
                                                            isSelected
                                                                ? 'text-primary-foreground'
                                                                : 'text-foreground'
                                                        }`}
                                                    >
                                                        {title}
                                                    </p>
                                                </div>
                                                <p
                                                    className={`text-xs leading-relaxed ${
                                                        isSelected
                                                            ? 'text-primary-foreground/80'
                                                            : 'text-muted-foreground'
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
                                            description:
                                                'Guests can register themselves via link or QR code to get a pass.',
                                            Icon: UserPlus,
                                        },
                                        {
                                            allowSelf: false,
                                            title: 'Admin-Only (Invite Only)',
                                            description:
                                                'Only admins can add or import guests. Public registration is closed.',
                                            Icon: Lock,
                                        },
                                    ].map(({ allowSelf, title, description, Icon }) => {
                                        const isSelected =
                                            data.allow_self_registration === allowSelf;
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
                                                        : 'bg-background/80 text-foreground hover:bg-background dark:bg-muted/60 dark:hover:bg-muted'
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
                                                                : 'bg-muted text-foreground'
                                                        }`}
                                                    >
                                                        <Icon className="h-4 w-4" />
                                                    </span>
                                                    <p
                                                        className={`text-sm font-semibold ${
                                                            isSelected
                                                                ? 'text-primary-foreground'
                                                                : 'text-foreground'
                                                        }`}
                                                    >
                                                        {title}
                                                    </p>
                                                </div>
                                                <p
                                                    className={`text-xs leading-relaxed ${
                                                        isSelected
                                                            ? 'text-primary-foreground/80'
                                                            : 'text-muted-foreground'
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

                            {/* Check-In Method */}
                            <div className="grid gap-3">
                                <Label>Check-In Method</Label>
                                <div className="flex items-start gap-2.5 rounded-2xl bg-amber-500/15 p-3.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                                    <div>
                                        <p className="font-semibold">
                                            Check-in method cannot be changed after event creation
                                        </p>
                                        <p className="mt-0.5 opacity-90">
                                            Choose carefully before continuing. Locking this setting ensures issued digital passes, printed QR codes, and scanner rules remain consistent throughout your event.
                                        </p>
                                    </div>
                                </div>
                                <CheckinModePicker
                                    value={data.checkin_mode}
                                    onChange={(mode) =>
                                        setData((prev) => ({ ...prev, checkin_mode: mode }))
                                    }
                                />
                                <InputError message={errors.checkin_mode} />
                            </div>
                        </div>
                    )}

                    {/* STEP 3: BANNER & LIVE PREVIEWS */}
                    {currentStep === 3 && (
                        <div className="space-y-6">
                            {/* Banner Upload Card */}
                            <div className="space-y-4 rounded-3xl bg-muted/40 p-6 dark:bg-card">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-start gap-3">
                                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background text-foreground">
                                            <ImagePlus className="h-4 w-4" />
                                        </span>
                                        <div>
                                            <h2 className="text-lg font-semibold text-foreground">
                                                Event Banner
                                            </h2>
                                            <p className="mt-0.5 text-xs text-muted-foreground">
                                                Used across your event page, event cards, digital passes, and downloaded pass images.
                                            </p>
                                        </div>
                                    </div>
                                    {preview && (
                                        <button
                                            type="button"
                                            onClick={clearBanner}
                                            className="inline-flex items-center gap-1.5 rounded-full bg-background px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-destructive"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            Remove Banner
                                        </button>
                                    )}
                                </div>

                                <div className="grid gap-2">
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
                                        Optional — JPG, PNG, or WebP. Large images are automatically optimized before upload.
                                    </p>
                                </div>
                            </div>

                            {/* Live Previews Card */}
                            <div className="space-y-4 rounded-3xl bg-muted/40 p-6 dark:bg-card">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                        <Eye className="h-4 w-4" />
                                        Live Previews
                                    </div>
                                    <div className="inline-flex rounded-full bg-background p-1 dark:bg-muted/60">
                                        <button
                                            type="button"
                                            onClick={() => setPreviewTab('ticket')}
                                            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                                                previewTab === 'ticket'
                                                    ? 'bg-primary text-primary-foreground'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            Digital Ticket
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPreviewTab('event')}
                                            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                                                previewTab === 'event'
                                                    ? 'bg-primary text-primary-foreground'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            Event Page
                                        </button>
                                    </div>
                                </div>

                                {previewTab === 'ticket' ? (
                                    <div className="space-y-2">
                                        <DigitalPassCard
                                            eventName={resolvedName}
                                            bannerUrl={resolvedBanner}
                                            dateLabel={resolvedDate}
                                            timeLabel={resolvedTime}
                                            locationLabel={resolvedLocation}
                                            fullName="Alex Rivera (Sample Guest)"
                                            contactNumber="0917 123 4567"
                                            email="alex.rivera@example.com"
                                            qrValue={
                                                data.checkin_mode === 'qr_ticket'
                                                    ? 'KAIROSCAN-OPAQUE-ENCRYPTED-PREVIEW-TOKEN-9X4M2P7Q8W3R5T6Y'
                                                    : null
                                            }
                                            isPaidEvent={data.is_paid}
                                            isPaid={false}
                                            checkinMode={data.checkin_mode}
                                            compact
                                        />
                                        <p className="text-center text-xs text-muted-foreground">
                                            Downloaded pass PNGs use this exact same banner, layout, and QR design.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-4 overflow-hidden rounded-2xl bg-background p-5 dark:bg-muted/30">
                                        <div className="aspect-video max-h-60 w-full overflow-hidden rounded-2xl bg-muted/40">
                                            <img
                                                src={resolvedBanner}
                                                alt={resolvedName}
                                                className="h-full w-full object-cover"
                                            />
                                        </div>

                                        <div className="space-y-3">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h3 className="text-2xl font-bold tracking-tight text-foreground">
                                                    {resolvedName}
                                                </h3>
                                                <span className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                                                    {data.is_paid ? (
                                                        <>
                                                            <CreditCard className="h-3.5 w-3.5" />
                                                            Paid Event
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Ticket className="h-3.5 w-3.5" />
                                                            Free Event
                                                        </>
                                                    )}
                                                </span>
                                                {!data.allow_self_registration && (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
                                                        Admin-Only Guests
                                                    </span>
                                                )}
                                            </div>

                                            <div className="grid gap-3 rounded-2xl bg-muted/40 p-4 text-sm sm:grid-cols-3">
                                                <div className="flex items-start gap-2">
                                                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                                                    <div>
                                                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                                            Location
                                                        </p>
                                                        <p className="text-foreground">{resolvedLocation}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-start gap-2">
                                                    <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                                                    <div>
                                                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                                            Date
                                                        </p>
                                                        <p className="text-foreground">{resolvedDate}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-start gap-2">
                                                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                                                    <div>
                                                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                                            Time
                                                        </p>
                                                        <p className="text-foreground">{resolvedTime}</p>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-start gap-3 rounded-2xl bg-muted/40 p-4">
                                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                    <CheckinIcon className="h-4 w-4" />
                                                </span>
                                                <div>
                                                    <p className="text-sm font-semibold text-foreground">
                                                        {activeCheckinMethod.title}
                                                    </p>
                                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                                        {activeCheckinMethod.shortDescription}
                                                    </p>
                                                </div>
                                            </div>

                                            {data.description.trim() && (
                                                <div className="rounded-2xl bg-muted/40 p-4">
                                                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                                        About This Event
                                                    </p>
                                                    <p className="mt-1 text-sm leading-relaxed text-foreground">
                                                        {data.description.trim()}
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Wizard Footer Actions: Go Back / Next / Create Event */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        {currentStep === 1 ? (
                            <Link
                                href="/events"
                                className="inline-flex items-center gap-2 rounded-full bg-muted px-5 py-2.5 text-sm font-medium text-foreground transition hover:bg-muted/80"
                            >
                                Cancel
                            </Link>
                        ) : (
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={goBack}
                                disabled={processing}
                                className="gap-2"
                            >
                                <ArrowLeft className="h-4 w-4" />
                                Go Back
                            </Button>
                        )}

                        {currentStep < 3 ? (
                            <Button
                                key="wizard-next-button"
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault();
                                    goNext();
                                }}
                                className="gap-2"
                            >
                                Next
                                <ArrowRight className="h-4 w-4" />
                            </Button>
                        ) : (
                            <Button
                                key="wizard-submit-button"
                                type="button"
                                onClick={submitEvent}
                                disabled={processing}
                                className="gap-2"
                            >
                                {processing ? 'Creating Event...' : 'Create Event'}
                            </Button>
                        )}
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
