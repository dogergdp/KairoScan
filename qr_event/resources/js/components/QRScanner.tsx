import { LiveQrCamera } from '@/components/live-qr-camera';

interface QRScannerProps {
    isOpen: boolean;
    onClose: () => void;
    onScan: (decodedText: string) => void;
}

export default function QRScanner({ isOpen, onClose, onScan }: QRScannerProps) {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-3xl bg-card p-6 text-card-foreground shadow-2xl">
                <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-xl font-bold text-foreground">Scan QR Code</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:text-foreground"
                    >
                        ×
                    </button>
                </div>

                <LiveQrCamera active={isOpen} onScan={onScan} />

                <p className="mt-3 text-center text-xs text-muted-foreground">
                    Point your camera at a QR code — or upload a QR image below.
                </p>
            </div>
        </div>
    );
}
