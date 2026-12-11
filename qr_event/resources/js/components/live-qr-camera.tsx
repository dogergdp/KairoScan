import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, ImageUp, RefreshCw, SwitchCamera } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface LiveQrCameraProps {
    active: boolean;
    onScan: (decodedText: string) => void;
    onError?: (message: string) => void;
    className?: string;
}

interface CameraDevice {
    id: string;
    label: string;
}

export function LiveQrCamera({ active, onScan, onError, className = '' }: LiveQrCameraProps) {
    const rawId = useId();
    const elementId = `kairoscan-live-qr-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

    const qrInstanceRef = useRef<Html5Qrcode | null>(null);
    const isRunningRef = useRef(false);
    const hasEmittedRef = useRef(false);
    const onScanRef = useRef(onScan);
    const onErrorRef = useRef(onError);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [cameras, setCameras] = useState<CameraDevice[]>([]);
    const [cameraIndex, setCameraIndex] = useState(0);
    const [retryNonce, setRetryNonce] = useState(0);
    const [starting, setStarting] = useState(false);
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [fileError, setFileError] = useState<string | null>(null);

    useEffect(() => {
        onScanRef.current = onScan;
    }, [onScan]);

    useEffect(() => {
        onErrorRef.current = onError;
    }, [onError]);

    useEffect(() => {
        if (!active) return;

        let cancelled = false;
        hasEmittedRef.current = false;
        setStarting(true);
        setCameraError(null);
        setFileError(null);

        const stopInstance = async (instance: Html5Qrcode | null) => {
            if (!instance) return;
            try {
                if (isRunningRef.current) {
                    isRunningRef.current = false;
                    await instance.stop();
                }
            } catch {
                // Ignore if already stopped
            }
            try {
                await instance.clear();
            } catch {
                // Ignore DOM cleanup races
            }
        };

        const startScanner = async () => {
            if (!document.getElementById(elementId)) return;

            const instance = new Html5Qrcode(elementId, {
                formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
                experimentalFeatures: {
                    useBarCodeDetectorIfSupported: true,
                },
                verbose: false,
            });
            qrInstanceRef.current = instance;

            // Full-frame QR scanning (no cropping qrbox) + mirrored webcam support
            const scanConfig = {
                fps: 15,
                disableFlip: false,
            };

            const handleSuccess = (decodedText: string) => {
                const cleaned = decodedText.trim();
                if (!cleaned || hasEmittedRef.current || cancelled) return;
                hasEmittedRef.current = true;
                stopInstance(instance).catch(() => {});
                onScanRef.current(cleaned);
            };

            const handleFrameMiss = () => {
                // Normal when no QR code is currently in frame
            };

            try {
                // Discover available cameras for the switcher button (prefers back camera)
                let discovered: CameraDevice[] = [];
                try {
                    const list = await Html5Qrcode.getCameras();
                    discovered = list.map((cam) => ({ id: cam.id, label: cam.label || 'Camera' }));
                    if (!cancelled) {
                        setCameras(discovered);
                    }
                } catch {
                    // Proceed with facingMode constraint if enumeration requires active grant first
                }

                if (cancelled) {
                    await stopInstance(instance);
                    return;
                }

                const chosenCamera =
                    discovered.length > 0 && cameraIndex > 0
                        ? discovered[cameraIndex % discovered.length]
                        : null;

                if (chosenCamera) {
                    await instance.start(chosenCamera.id, scanConfig, handleSuccess, handleFrameMiss);
                } else {
                    try {
                        await instance.start(
                            { facingMode: 'environment' },
                            scanConfig,
                            handleSuccess,
                            handleFrameMiss,
                        );
                    } catch {
                        // Fallback for laptops/devices without a rear-facing camera constraint
                        if (discovered.length > 0) {
                            await instance.start(
                                discovered[0].id,
                                scanConfig,
                                handleSuccess,
                                handleFrameMiss,
                            );
                        } else {
                            await instance.start(
                                { facingMode: 'user' },
                                scanConfig,
                                handleSuccess,
                                handleFrameMiss,
                            );
                        }
                    }
                }

                if (cancelled) {
                    isRunningRef.current = true;
                    await stopInstance(instance);
                    return;
                }

                isRunningRef.current = true;
                setStarting(false);
                setCameraError(null);

                // Refresh camera labels after permission is granted
                if (discovered.length === 0) {
                    Html5Qrcode.getCameras()
                        .then((list) => {
                            if (!cancelled) {
                                setCameras(
                                    list.map((cam) => ({ id: cam.id, label: cam.label || 'Camera' })),
                                );
                            }
                        })
                        .catch(() => {});
                }
            } catch (err: any) {
                if (cancelled) return;
                setStarting(false);
                const msg = err?.message || String(err);
                let friendly = 'Unable to start camera. Check permissions or upload a QR image below.';
                if (msg.includes('Permission') || msg.includes('NotAllowedError')) {
                    friendly = 'Camera permission was denied. Allow camera access in your browser settings and try again.';
                } else if (msg.includes('NotFoundError') || msg.includes('OverconstrainedError')) {
                    friendly = 'No usable camera was found on this device. You can still upload a QR image below.';
                } else if (!window.isSecureContext) {
                    friendly = 'Camera scanning requires HTTPS. Open the site over https:// or enter the code manually.';
                }
                setCameraError(friendly);
                onErrorRef.current?.(friendly);
            }
        };

        startScanner();

        return () => {
            cancelled = true;
            const instance = qrInstanceRef.current;
            qrInstanceRef.current = null;
            stopInstance(instance).catch(() => {});
        };
    }, [active, elementId, cameraIndex, retryNonce]);

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        setFileError(null);

        try {
            let instance = qrInstanceRef.current;
            if (instance && isRunningRef.current) {
                isRunningRef.current = false;
                await instance.stop().catch(() => {});
            }
            if (!instance) {
                instance = new Html5Qrcode(elementId, {
                    formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
                    verbose: false,
                });
                qrInstanceRef.current = instance;
            }
            const decoded = await instance.scanFile(file, false);
            if (decoded?.trim()) {
                hasEmittedRef.current = true;
                onScanRef.current(decoded.trim());
            } else {
                setFileError('No QR code found in that image.');
                setRetryNonce((n) => n + 1);
            }
        } catch {
            setFileError('Could not read a QR code from that image. Make sure the full QR is clear and uncropped.');
            setRetryNonce((n) => n + 1);
        }
    };

    return (
        <div className={`space-y-3 ${className}`}>
            <div className="relative overflow-hidden rounded-2xl bg-neutral-950">
                <div
                    id={elementId}
                    className="min-h-[260px] w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover"
                />

                {/* Clean subtle targeting guide (purely visual — decoding scans the entire frame) */}
                {!cameraError && !starting && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <div className="relative h-52 w-52 max-w-[70%] max-h-[70%]">
                            <span className="absolute left-0 top-0 h-7 w-7 rounded-tl-xl border-l-[3px] border-t-[3px] border-white/85" />
                            <span className="absolute right-0 top-0 h-7 w-7 rounded-tr-xl border-r-[3px] border-t-[3px] border-white/85" />
                            <span className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-xl border-b-[3px] border-l-[3px] border-white/85" />
                            <span className="absolute bottom-0 right-0 h-7 w-7 rounded-br-xl border-b-[3px] border-r-[3px] border-white/85" />
                        </div>
                    </div>
                )}

                {starting && !cameraError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-neutral-950/85 text-white">
                        <Camera className="h-6 w-6 animate-pulse opacity-80" />
                        <p className="text-xs font-medium text-white/80">Starting camera…</p>
                    </div>
                )}

                {cameraError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-neutral-950/95 p-6 text-center text-white">
                        <p className="max-w-xs text-xs leading-relaxed text-white/85">{cameraError}</p>
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => setRetryNonce((n) => n + 1)}
                            className="gap-1.5 rounded-full"
                        >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Retry Camera
                        </Button>
                    </div>
                )}
            </div>

            {fileError && (
                <p className="text-center text-xs font-medium text-destructive">{fileError}</p>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2">
                {cameras.length > 1 && !cameraError && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setCameraIndex((i) => i + 1)}
                        className="gap-1.5 rounded-full text-xs"
                    >
                        <SwitchCamera className="h-3.5 w-3.5" />
                        Switch Camera
                    </Button>
                )}

                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                />
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="gap-1.5 rounded-full text-xs"
                >
                    <ImageUp className="h-3.5 w-3.5" />
                    Scan QR Image
                </Button>
            </div>
        </div>
    );
}
