import { Head, Link, usePage } from '@inertiajs/react';
import {
    Copy,
    Download,
    ExternalLink,
    Eye,
    EyeOff,
    QrCode,
} from 'lucide-react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { BackButton } from '@/components/back-button';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface QRCodeData {
    id: number;
    name: string;
    token: string;
    code: string;
    event: {
        id: number;
        name: string;
        banner_image?: string | null;
        banner_url?: string;
    };
}

type QRViewerProps = {
    qrCode: QRCodeData;
    isAdmin?: boolean;
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = src;
    });
}

function drawCoverImage(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number,
) {
    const imgRatio = img.width / img.height;
    const boxRatio = w / h;
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;

    if (imgRatio > boxRatio) {
        sw = img.height * boxRatio;
        sx = (img.width - sw) / 2;
    } else {
        sh = img.width / boxRatio;
        sy = (img.height - sh) / 2;
    }

    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

export default function QRViewer() {
    const { qrCode, isAdmin = false } = usePage().props as unknown as QRViewerProps;
    const [showToken, setShowToken] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const qrCanvasRef = useRef<HTMLCanvasElement>(null);
    const defaultBannerUrl = '/images/default-event.svg';

    const qrValue =
        typeof window !== 'undefined'
            ? `${window.location.origin}/qr/${qrCode.token}`
            : `/qr/${qrCode.token}`;

    const bannerUrl = useMemo(() => {
        if (qrCode.event.banner_url) {
            return qrCode.event.banner_url;
        }

        const image = qrCode.event.banner_image;
        if (!image) return defaultBannerUrl;

        if (
            image.startsWith('http://') ||
            image.startsWith('https://') ||
            image.startsWith('data:') ||
            image.startsWith('blob:') ||
            image.startsWith('/')
        ) {
            return image;
        }

        return `/storage/${image}`;
    }, [qrCode.event.banner_url, qrCode.event.banner_image]);

    const copyToClipboard = (text: string, label = 'Copied to clipboard') => {
        navigator.clipboard.writeText(text);
        toast.success(label);
    };

    const createFilename = (suffix = '') => {
        const safeEvent = qrCode.event.name.replace(/[^a-zA-Z0-9-_]+/g, '_');
        const safeName = qrCode.name.replace(/[^a-zA-Z0-9-_]+/g, '_');
        return `${safeEvent}_${safeName}${suffix}.png`;
    };

    const downloadCanvas = (canvas: HTMLCanvasElement, filename: string) => {
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png');
        link.download = filename;
        link.click();
    };

    const downloadQRImage = async (withBanner: boolean) => {
        if (!qrCanvasRef.current) {
            toast.error('QR code is not ready yet');
            return;
        }

        setIsDownloading(true);
        try {
            const sourceCanvas = qrCanvasRef.current;

            if (withBanner) {
                const width = 1200;
                const height = 1480;
                const bannerHeight = 420;
                const radius = 44;

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;

                ctx.clearRect(0, 0, width, height);
                ctx.save();
                ctx.beginPath();
                ctx.roundRect(0, 0, width, height, radius);
                ctx.clip();

                // Light KairoScan card surface
                ctx.fillStyle = '#F4F4F5';
                ctx.fillRect(0, 0, width, height);

                // Top Event Banner
                const bannerImg =
                    (await loadImage(bannerUrl)) ?? (await loadImage(defaultBannerUrl));
                if (bannerImg) {
                    drawCoverImage(ctx, bannerImg, 0, 0, width, bannerHeight);
                } else {
                    ctx.fillStyle = '#18181B';
                    ctx.fillRect(0, 0, width, bannerHeight);
                }

                // Gradient overlay
                const grad = ctx.createLinearGradient(0, 0, 0, bannerHeight);
                grad.addColorStop(0, 'rgba(0,0,0,0.08)');
                grad.addColorStop(0.55, 'rgba(0,0,0,0.45)');
                grad.addColorStop(1, 'rgba(0,0,0,0.88)');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, width, bannerHeight);

                // Banner Text
                ctx.textAlign = 'center';
                ctx.fillStyle = 'rgba(255,255,255,0.82)';
                ctx.font = '600 22px system-ui, -apple-system, sans-serif';
                ctx.fillText('EVENT QR CODE', width / 2, bannerHeight - 134);

                ctx.fillStyle = '#FFFFFF';
                ctx.font = '800 54px system-ui, -apple-system, sans-serif';
                ctx.fillText(qrCode.name.slice(0, 32), width / 2, bannerHeight - 72);

                ctx.fillStyle = 'rgba(255,255,255,0.88)';
                ctx.font = '500 28px system-ui, -apple-system, sans-serif';
                ctx.fillText(qrCode.event.name.slice(0, 44), width / 2, bannerHeight - 28);

                // White QR Tile
                const qrSize = 680;
                const qrPad = 48;
                const tileSize = qrSize + qrPad * 2;
                const tileX = (width - tileSize) / 2;
                const tileY = bannerHeight + 84;

                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath();
                ctx.roundRect(tileX, tileY, tileSize, tileSize, 40);
                ctx.fill();

                ctx.drawImage(sourceCanvas, tileX + qrPad, tileY + qrPad, qrSize, qrSize);

                // Footer instructions & short ID
                ctx.fillStyle = '#18181B';
                ctx.font = '600 28px system-ui, -apple-system, sans-serif';
                ctx.fillText('Scan with KairoScan or your phone camera', width / 2, tileY + tileSize + 72);

                ctx.fillStyle = '#71717A';
                ctx.font = '500 20px ui-monospace, SFMono-Regular, Menlo, monospace';
                ctx.fillText(`KairoScan • ID ${qrCode.token.substring(0, 8)}`, width / 2, height - 48);

                ctx.restore();
                downloadCanvas(canvas, createFilename('_Poster'));
            } else {
                const outputSize = 960;
                const qrOnlyCanvas = document.createElement('canvas');
                qrOnlyCanvas.width = outputSize;
                qrOnlyCanvas.height = outputSize;
                const ctx = qrOnlyCanvas.getContext('2d');
                if (!ctx) return;

                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, outputSize, outputSize);

                const qrSize = 800;
                const offset = (outputSize - qrSize) / 2;
                ctx.drawImage(sourceCanvas, offset, offset, qrSize, qrSize);

                downloadCanvas(qrOnlyCanvas, createFilename('_QR'));
            }

            toast.success('QR code image downloaded');
        } catch (error) {
            toast.error('Failed to download QR code');
            console.error(error);
        } finally {
            setIsDownloading(false);
        }
    };

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Event QR Codes', href: '/admin/qr-codes' },
        { title: qrCode.name, href: `/admin/qr/${qrCode.id}/view` },
    ];

    const content = (
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-6">
            {!isAdmin && (
                <div>
                    <BackButton href="/" label="Back" />
                </div>
            )}

            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                {/* Left: Event QR Poster Card */}
                <div className="overflow-hidden rounded-3xl bg-muted/40 shadow-sm dark:bg-card lg:col-span-7">
                    {/* Event Banner Header */}
                    <div className="relative h-44 w-full overflow-hidden sm:h-52">
                        <img
                            src={bannerUrl}
                            alt={qrCode.event.name}
                            className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                        <div className="absolute inset-x-6 bottom-5 text-white">
                            <p className="text-[11px] font-semibold uppercase tracking-widest text-white/80">
                                Event QR Code
                            </p>
                            <h1 className="mt-0.5 text-2xl font-extrabold leading-tight sm:text-3xl">
                                {qrCode.name}
                            </h1>
                            <p className="mt-1 text-sm text-white/85">{qrCode.event.name}</p>
                        </div>
                    </div>

                    {/* Centered QR Body */}
                    <div className="flex flex-col items-center justify-center gap-5 p-8 text-center">
                        <div className="rounded-3xl bg-white p-5 shadow-sm">
                            <QRCodeSVG
                                value={qrValue}
                                size={240}
                                level="H"
                                marginSize={2}
                                imageSettings={{
                                    src: '/images/app-logo.svg',
                                    height: 46,
                                    width: 46,
                                    excavate: true,
                                }}
                            />
                            <QRCodeCanvas
                                value={qrValue}
                                size={560}
                                level="H"
                                marginSize={2}
                                className="hidden"
                                ref={qrCanvasRef}
                                imageSettings={{
                                    src: '/images/app-logo.svg',
                                    height: 108,
                                    width: 108,
                                    excavate: true,
                                }}
                            />
                        </div>

                        <div className="space-y-2">
                            <p className="text-sm font-medium text-foreground">
                                Scan this QR code to open {qrCode.name.toLowerCase()}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Works with the KairoScan scanner or any smartphone camera.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-2">
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => copyToClipboard(qrValue, 'QR URL copied')}
                                className="gap-1.5"
                            >
                                <Copy className="h-3.5 w-3.5" />
                                Copy URL
                            </Button>
                            <a
                                href={qrValue}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-background px-4 text-xs font-medium text-foreground transition hover:bg-muted dark:bg-muted/60"
                            >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Open Link
                            </a>
                        </div>
                    </div>
                </div>

                {/* Right: Download Options & QR Details */}
                <div className="space-y-5 lg:col-span-5">
                    <div className="space-y-4 rounded-3xl bg-muted/40 p-6 dark:bg-card">
                        <div>
                            <h2 className="text-lg font-semibold text-foreground">Download QR Code</h2>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Export a ready-to-print poster with your event banner or a clean QR-only image.
                            </p>
                        </div>

                        <div className="space-y-2.5">
                            <Button
                                type="button"
                                onClick={() => downloadQRImage(true)}
                                disabled={isDownloading}
                                className="w-full gap-2"
                            >
                                <Download className="h-4 w-4" />
                                {isDownloading ? 'Generating...' : 'Download Poster with Banner'}
                            </Button>

                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => downloadQRImage(false)}
                                disabled={isDownloading}
                                className="w-full gap-2"
                            >
                                <QrCode className="h-4 w-4" />
                                Download QR Only
                            </Button>
                        </div>
                    </div>

                    <div className="space-y-4 rounded-3xl bg-muted/40 p-6 dark:bg-card">
                        <h3 className="text-base font-semibold text-foreground">QR Code Details</h3>

                        <div className="space-y-3 text-sm">
                            <div className="rounded-2xl bg-background/70 p-3.5 dark:bg-muted/40">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Event
                                </p>
                                {isAdmin ? (
                                    <Link
                                        href={`/events/${qrCode.event.id}`}
                                        className="mt-1 inline-block font-semibold text-foreground hover:text-primary hover:underline"
                                    >
                                        {qrCode.event.name}
                                    </Link>
                                ) : (
                                    <p className="mt-1 font-semibold text-foreground">
                                        {qrCode.event.name}
                                    </p>
                                )}
                            </div>

                            <div className="rounded-2xl bg-background/70 p-3.5 dark:bg-muted/40">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    QR Label
                                </p>
                                <p className="mt-1 font-semibold text-foreground">{qrCode.name}</p>
                            </div>

                            <div className="rounded-2xl bg-background/70 p-3.5 dark:bg-muted/40">
                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                        Token ID
                                    </p>
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => setShowToken((prev) => !prev)}
                                            aria-label={showToken ? 'Hide token' : 'Show token'}
                                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
                                        >
                                            {showToken ? (
                                                <EyeOff className="h-3.5 w-3.5" />
                                            ) : (
                                                <Eye className="h-3.5 w-3.5" />
                                            )}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => copyToClipboard(qrCode.token, 'Token copied')}
                                            aria-label="Copy token"
                                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
                                        >
                                            <Copy className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>
                                <code className="mt-1 block break-all font-mono text-xs text-foreground">
                                    {showToken ? qrCode.token : `${qrCode.token.substring(0, 8)}••••••••••••••••`}
                                </code>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    if (isAdmin) {
        return (
            <AppLayout breadcrumbs={breadcrumbs}>
                <Head title={`QR Code — ${qrCode.name}`} />
                {content}
            </AppLayout>
        );
    }

    return (
        <div className="min-h-screen bg-background py-6 text-foreground">
            <Head title={`QR Code — ${qrCode.name}`} />
            {content}
        </div>
    );
}
