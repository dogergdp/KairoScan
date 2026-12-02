import type { CheckinMode } from '@/pages/events/components/CheckinModePicker';

export interface PassDownloadData {
    eventName: string;
    bannerUrl: string;
    dateLabel: string;
    timeLabel: string;
    locationLabel: string;
    fullName: string;
    lastName?: string;
    contactNumber?: string | null;
    email?: string | null;
    isPaidEvent: boolean;
    isPaid: boolean;
    amountPaid?: string | number | null;
    paymentType?: string | null;
    isAttended: boolean;
    attendedTimeFormatted?: string | null;
    isExpired: boolean;
    checkinMode: CheckinMode;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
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

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let out = text;
    while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
        out = out.slice(0, -1);
    }
    return `${out}…`;
}

function wrapTextLines(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
    maxLines = 2,
): string[] {
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let current = '';

    for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (ctx.measureText(candidate).width <= maxWidth) {
            current = candidate;
        } else {
            if (current) {
                lines.push(current);
                if (lines.length === maxLines - 1) {
                    const remaining = words.slice(words.indexOf(word)).join(' ');
                    lines.push(truncateText(ctx, remaining, maxWidth));
                    return lines;
                }
            }
            current = word;
        }
    }

    if (current) lines.push(current);
    return lines;
}

/**
 * Draw crisp Lucide-style stroke icons directly onto Canvas 2D so the downloaded pass
 * matches DigitalPassCard visually without relying on html2canvas (which fails on oklch).
 */
function drawIcon(
    ctx: CanvasRenderingContext2D,
    name:
        | 'phone'
        | 'mail'
        | 'calendar'
        | 'clock'
        | 'map-pin'
        | 'shield-check'
        | 'alert-triangle'
        | 'check-circle'
        | 'qr-code'
        | 'clipboard-check',
    x: number,
    y: number,
    size: number,
    color: string,
) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 24, size / 24);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    switch (name) {
        case 'phone': {
            ctx.beginPath();
            ctx.moveTo(22, 16.92);
            ctx.lineTo(22, 19.92);
            ctx.arcTo(22, 22, 19.8, 21.9, 2);
            ctx.bezierCurveTo(13, 21.2, 7.2, 16.5, 4.1, 10.2);
            ctx.bezierCurveTo(2.7, 7.3, 2.2, 4.9, 2.1, 4.1);
            ctx.arcTo(2, 2, 4.1, 2, 2);
            ctx.lineTo(7.1, 2);
            ctx.lineTo(8.8, 6.4);
            ctx.lineTo(6.7, 8.2);
            ctx.quadraticCurveTo(9, 13.4, 15.8, 17.3);
            ctx.lineTo(17.6, 15.2);
            ctx.closePath();
            ctx.stroke();
            break;
        }
        case 'mail': {
            ctx.beginPath();
            ctx.roundRect(2, 4, 20, 16, 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(2, 7);
            ctx.lineTo(12, 13);
            ctx.lineTo(22, 7);
            ctx.stroke();
            break;
        }
        case 'calendar': {
            ctx.beginPath();
            ctx.roundRect(3, 4, 18, 18, 2);
            ctx.moveTo(16, 2);
            ctx.lineTo(16, 6);
            ctx.moveTo(8, 2);
            ctx.lineTo(8, 6);
            ctx.moveTo(3, 10);
            ctx.lineTo(21, 10);
            ctx.stroke();
            break;
        }
        case 'clock': {
            ctx.beginPath();
            ctx.arc(12, 12, 10, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(12, 6);
            ctx.lineTo(12, 12);
            ctx.lineTo(16, 14);
            ctx.stroke();
            break;
        }
        case 'map-pin': {
            ctx.beginPath();
            ctx.moveTo(12, 22);
            ctx.bezierCurveTo(12, 22, 20, 15.2, 20, 10);
            ctx.arc(12, 10, 8, 0, Math.PI, true);
            ctx.bezierCurveTo(4, 15.2, 12, 22, 12, 22);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(12, 10, 3, 0, Math.PI * 2);
            ctx.stroke();
            break;
        }
        case 'shield-check': {
            ctx.beginPath();
            ctx.moveTo(12, 22);
            ctx.bezierCurveTo(12, 22, 20, 18, 20, 12);
            ctx.lineTo(20, 5);
            ctx.lineTo(12, 2);
            ctx.lineTo(4, 5);
            ctx.lineTo(4, 12);
            ctx.bezierCurveTo(4, 18, 12, 22, 12, 22);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(9, 12);
            ctx.lineTo(11, 14);
            ctx.lineTo(15, 10);
            ctx.stroke();
            break;
        }
        case 'alert-triangle': {
            ctx.beginPath();
            ctx.moveTo(10.3, 3.86);
            ctx.lineTo(1.82, 18);
            ctx.quadraticCurveTo(1, 19.5, 2.5, 20.5);
            ctx.lineTo(21.5, 20.5);
            ctx.quadraticCurveTo(23, 19.5, 22.18, 18);
            ctx.lineTo(13.7, 3.86);
            ctx.quadraticCurveTo(12, 1.5, 10.3, 3.86);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(12, 9);
            ctx.lineTo(12, 13.5);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(12, 17, 1, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'check-circle': {
            ctx.beginPath();
            ctx.arc(12, 12, 10, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(9, 12);
            ctx.lineTo(11, 14);
            ctx.lineTo(15.5, 9.5);
            ctx.stroke();
            break;
        }
        case 'qr-code': {
            ctx.beginPath();
            ctx.roundRect(3, 3, 6, 6, 1);
            ctx.roundRect(15, 3, 6, 6, 1);
            ctx.roundRect(3, 15, 6, 6, 1);
            ctx.stroke();
            ctx.fillRect(15, 15, 2.5, 2.5);
            ctx.fillRect(18.5, 18.5, 2.5, 2.5);
            ctx.fillRect(18.5, 15, 2.5, 2.5);
            ctx.fillRect(15, 18.5, 2.5, 2.5);
            break;
        }
        case 'clipboard-check': {
            ctx.beginPath();
            ctx.roundRect(8, 2, 8, 4, 1);
            ctx.stroke();
            ctx.beginPath();
            ctx.roundRect(4, 4, 16, 18, 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(9, 14);
            ctx.lineTo(11, 16);
            ctx.lineTo(15, 12);
            ctx.stroke();
            break;
        }
    }

    ctx.restore();
}

export async function downloadConsistentPassImage(
    qrCanvas: HTMLCanvasElement,
    data: PassDownloadData,
): Promise<void> {
    const isUnpaidOnPaidEvent = data.isPaidEvent && !data.isPaid;
    const isDark =
        typeof document !== 'undefined' &&
        document.documentElement.classList.contains('dark');

    // Match DigitalPassCard semantic light/dark palette
    const palette = isDark
        ? {
              surface: isUnpaidOnPaidEvent ? '#29150B' : '#171717',
              innerBox: isUnpaidOnPaidEvent ? 'rgba(38, 38, 38, 0.72)' : '#262626',
              pillBg: '#262626',
              textPrimary: '#FAFAFA',
              textMuted: '#A1A1AA',
              divider: isUnpaidOnPaidEvent ? 'rgba(249, 115, 22, 0.5)' : '#3F3F46',
              paidBg: 'rgba(16, 185, 129, 0.14)',
              attendedBg: 'rgba(16, 185, 129, 0.18)',
          }
        : {
              surface: isUnpaidOnPaidEvent ? '#FFF7ED' : '#F4F4F5',
              innerBox: 'rgba(255, 255, 255, 0.82)',
              pillBg: 'rgba(255, 255, 255, 0.88)',
              textPrimary: '#09090B',
              textMuted: '#71717A',
              divider: isUnpaidOnPaidEvent ? '#FDBA74' : '#D4D4D8',
              paidBg: 'rgba(16, 185, 129, 0.12)',
              attendedBg: 'rgba(16, 185, 129, 0.15)',
          };

    const width = 1600;
    const bannerHeight = 340;
    const unpaidBannerHeight = isUnpaidOnPaidEvent ? 124 : 0;
    const bodyTop = bannerHeight + unpaidBannerHeight;
    const bodyHeight = data.isPaidEvent && data.isPaid ? 750 : 660;
    const height = bodyTop + bodyHeight;
    // Exact 5/12 vs 7/12 horizontal grid ratio matching DigitalPassCard (md:col-span-5 / md:col-span-7)
    const stubWidth = Math.round((width * 5) / 12);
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

    // Card Surface
    ctx.fillStyle = palette.surface;
    ctx.fillRect(0, 0, width, height);

    // 1. Top Event Banner
    const bannerImg =
        (await loadImage(data.bannerUrl)) ??
        (await loadImage('/images/default-event.svg'));

    if (bannerImg) {
        drawCoverImage(ctx, bannerImg, 0, 0, width, bannerHeight);
    } else {
        ctx.fillStyle = '#18181B';
        ctx.fillRect(0, 0, width, bannerHeight);
    }

    const overlay = ctx.createLinearGradient(0, 0, 0, bannerHeight);
    overlay.addColorStop(0, 'rgba(0, 0, 0, 0.04)');
    overlay.addColorStop(0.5, 'rgba(0, 0, 0, 0.38)');
    overlay.addColorStop(1, 'rgba(0, 0, 0, 0.86)');
    ctx.fillStyle = overlay;
    ctx.fillRect(0, 0, width, bannerHeight);

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.font = '600 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('DIGITAL EVENT PASS', 56, bannerHeight - 98);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 50px system-ui, -apple-system, sans-serif';
    ctx.fillText(truncateText(ctx, data.eventName, width - 380), 56, bannerHeight - 40);

    // Status Pill (exact match to DigitalPassCard)
    const statusText = isUnpaidOnPaidEvent
        ? 'UNPAID'
        : data.isAttended
          ? 'CHECKED IN'
          : data.isExpired
            ? 'EXPIRED'
            : 'ACTIVE PASS';
    const statusBg = isUnpaidOnPaidEvent
        ? '#F97316'
        : data.isAttended
          ? '#059669'
          : data.isExpired
            ? '#DC2626'
            : '#FFFFFF';
    const statusFg =
        isUnpaidOnPaidEvent || data.isAttended || data.isExpired ? '#FFFFFF' : '#09090B';

    ctx.font = '800 21px system-ui, -apple-system, sans-serif';
    const pillWidth = Math.max(175, ctx.measureText(statusText).width + 58);
    const pillHeight = 48;
    const pillX = width - 56 - pillWidth;
    const pillY = bannerHeight - 36 - pillHeight;

    ctx.fillStyle = statusBg;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillWidth, pillHeight, pillHeight / 2);
    ctx.fill();

    ctx.fillStyle = statusFg;
    ctx.textAlign = 'center';
    ctx.fillText(statusText, pillX + pillWidth / 2, pillY + 31);

    // 1b. Bright Orange Unpaid Banner (matches DigitalPassCard alert banner with icon)
    if (isUnpaidOnPaidEvent) {
        ctx.fillStyle = '#F97316';
        ctx.fillRect(0, bannerHeight, width, unpaidBannerHeight);

        drawIcon(ctx, 'alert-triangle', 56, bannerHeight + 36, 40, '#FFFFFF');

        ctx.textAlign = 'left';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 26px system-ui, -apple-system, sans-serif';
        ctx.fillText('UNPAID — PROCEED TO PAYMENT COUNTER', 114, bannerHeight + 54);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.font = '500 21px system-ui, -apple-system, sans-serif';
        ctx.fillText(
            'Payment is required before entry. Please settle your fee at the payment counter first.',
            114,
            bannerHeight + 90,
        );
    }

    // 2. Vertical Dashed Divider
    ctx.save();
    ctx.strokeStyle = palette.divider;
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(stubWidth, bodyTop);
    ctx.lineTo(stubWidth, height);
    ctx.stroke();
    ctx.restore();

    // 3. Left Stub: White QR Tile + Powered by KairoScan Pill Badge + Caption (NO Passcode)
    const qrBoxSize = 376;
    const qrPad = 30;
    const qrTileSize = qrBoxSize + qrPad * 2;
    const qrTileX = Math.round((stubWidth - qrTileSize) / 2);
    const stubContentHeight = qrTileSize + 34 + 44 + 28 + 52;
    const qrTileY = Math.round(bodyTop + (bodyHeight - stubContentHeight) / 2);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.08)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(qrTileX, qrTileY, qrTileSize, qrTileSize, 32);
    ctx.fill();
    ctx.restore();

    ctx.drawImage(qrCanvas, qrTileX + qrPad, qrTileY + qrPad, qrBoxSize, qrBoxSize);

    // "Powered by KairoScan" Pill Badge with ShieldCheck icon
    const badgeLabel = 'Powered by KairoScan';
    ctx.font = '600 20px system-ui, -apple-system, sans-serif';
    const badgeTextW = ctx.measureText(badgeLabel).width;
    const kBadgeW = badgeTextW + 76;
    const kBadgeH = 44;
    const kBadgeX = Math.round((stubWidth - kBadgeW) / 2);
    const kBadgeY = qrTileY + qrTileSize + 30;

    ctx.fillStyle = palette.pillBg;
    ctx.beginPath();
    ctx.roundRect(kBadgeX, kBadgeY, kBadgeW, kBadgeH, kBadgeH / 2);
    ctx.fill();

    drawIcon(ctx, 'shield-check', kBadgeX + 20, kBadgeY + 10, 24, palette.textPrimary);

    ctx.textAlign = 'left';
    ctx.fillStyle = palette.textPrimary;
    ctx.fillText(badgeLabel, kBadgeX + 52, kBadgeY + 29);

    // Staff Scanner Caption (exact match to DigitalPassCard)
    ctx.textAlign = 'center';
    ctx.fillStyle = palette.textMuted;
    ctx.font = '500 18px system-ui, -apple-system, sans-serif';
    const captionLines = wrapTextLines(
        ctx,
        'Encrypted QR readable only by authorized KairoScan staff scanners.',
        stubWidth - 96,
        2,
    );
    captionLines.forEach((line, i) => {
        ctx.fillText(line, stubWidth / 2, kBadgeY + kBadgeH + 34 + i * 26);
    });

    // 4. Right Panel: Pass Holder, Stacked Phone/Email, Schedule Box, Payment Box, Footer Box
    const rightX = stubWidth + 56;
    const rightWidth = width - rightX - 56;
    let cursorY = bodyTop + 62;

    // Pass Holder Eyebrow & Full Name
    ctx.textAlign = 'left';
    ctx.fillStyle = palette.textMuted;
    ctx.font = '600 19px system-ui, -apple-system, sans-serif';
    ctx.fillText('PASS HOLDER', rightX, cursorY);
    cursorY += 50;

    ctx.fillStyle = palette.textPrimary;
    ctx.font = '800 44px system-ui, -apple-system, sans-serif';
    ctx.fillText(truncateText(ctx, data.fullName, rightWidth), rightX, cursorY);
    cursorY += 26;

    // Stacked Phone & Email rows with icons (matches DigitalPassCard)
    ctx.font = '500 23px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = palette.textMuted;

    drawIcon(ctx, 'phone', rightX, cursorY + 4, 24, palette.textMuted);
    ctx.fillText(
        truncateText(ctx, data.contactNumber || 'No phone number', rightWidth - 38),
        rightX + 38,
        cursorY + 24,
    );
    cursorY += 38;

    drawIcon(ctx, 'mail', rightX, cursorY + 4, 24, palette.textMuted);
    ctx.fillText(
        truncateText(ctx, data.email || 'No email address', rightWidth - 38),
        rightX + 38,
        cursorY + 24,
    );
    cursorY += 54;

    // Schedule & Location Box (matches DigitalPassCard with Calendar / Clock / MapPin icons)
    const scheduleBoxH = 166;
    ctx.fillStyle = palette.innerBox;
    ctx.beginPath();
    ctx.roundRect(rightX, cursorY, rightWidth, scheduleBoxH, 28);
    ctx.fill();

    const scheduleRows: Array<{
        icon: 'calendar' | 'clock' | 'map-pin';
        text: string;
        primary: boolean;
    }> = [
        { icon: 'calendar', text: data.dateLabel, primary: true },
        { icon: 'clock', text: data.timeLabel, primary: false },
        { icon: 'map-pin', text: data.locationLabel, primary: false },
    ];

    scheduleRows.forEach((row, idx) => {
        const rowTop = cursorY + 26 + idx * 44;
        drawIcon(ctx, row.icon, rightX + 28, rowTop + 2, 24, palette.textMuted);
        ctx.fillStyle = row.primary ? palette.textPrimary : palette.textMuted;
        ctx.font = row.primary
            ? '600 23px system-ui, -apple-system, sans-serif'
            : '500 23px system-ui, -apple-system, sans-serif';
        ctx.fillText(
            truncateText(ctx, row.text, rightWidth - 96),
            rightX + 66,
            rowTop + 22,
        );
    });

    cursorY += scheduleBoxH + 26;

    // Payment Cleared Box (only on Paid Events when Paid — matches DigitalPassCard)
    if (data.isPaidEvent && data.isPaid) {
        const payBoxH = 108;
        ctx.fillStyle = palette.paidBg;
        ctx.beginPath();
        ctx.roundRect(rightX, cursorY, rightWidth, payBoxH, 28);
        ctx.fill();

        drawIcon(ctx, 'check-circle', rightX + 28, cursorY + 24, 26, '#059669');

        ctx.fillStyle = palette.textPrimary;
        ctx.font = '700 23px system-ui, -apple-system, sans-serif';
        ctx.fillText('Payment Cleared', rightX + 68, cursorY + 38);

        ctx.fillStyle = palette.textMuted;
        ctx.font = '500 18px system-ui, -apple-system, sans-serif';
        ctx.fillText(
            `₱${data.amountPaid ?? 0}${data.paymentType ? ` • ${data.paymentType}` : ''}`,
            rightX + 68,
            cursorY + 66,
        );

        ctx.fillStyle = palette.textMuted;
        ctx.font = '500 15px system-ui, -apple-system, sans-serif';
        ctx.fillText(
            'Admission status only — not an official receipt.',
            rightX + 68,
            cursorY + 92,
        );

        const paidW = 104;
        const paidH = 38;
        const paidX = rightX + rightWidth - 28 - paidW;
        const paidY = cursorY + Math.round((payBoxH - paidH) / 2);

        ctx.fillStyle = '#059669';
        ctx.beginPath();
        ctx.roundRect(paidX, paidY, paidW, paidH, paidH / 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.font = '700 18px system-ui, -apple-system, sans-serif';
        ctx.fillText('Paid', paidX + paidW / 2, paidY + 25);
        ctx.textAlign = 'left';

        cursorY += payBoxH + 24;
    }

    // Bottom Rounded Footer Box (matches DigitalPassCard — green Attendance Confirmed OR Entrance Instructions)
    const footerBoxH = 92;
    const footerY = Math.max(cursorY, height - 48 - footerBoxH);

    if (data.isAttended) {
        ctx.fillStyle = palette.attendedBg;
        ctx.beginPath();
        ctx.roundRect(rightX, footerY, rightWidth, footerBoxH, 28);
        ctx.fill();

        drawIcon(ctx, 'check-circle', rightX + 28, footerY + 29, 34, '#059669');

        ctx.fillStyle = palette.textPrimary;
        ctx.font = '700 23px system-ui, -apple-system, sans-serif';
        ctx.fillText('Attendance Confirmed', rightX + 76, footerY + 42);

        ctx.fillStyle = palette.textMuted;
        ctx.font = '500 19px system-ui, -apple-system, sans-serif';
        ctx.fillText(
            `Checked in ${data.attendedTimeFormatted ?? 'just now'}.`,
            rightX + 76,
            footerY + 72,
        );
    } else {
        ctx.fillStyle = palette.innerBox;
        ctx.beginPath();
        ctx.roundRect(rightX, footerY, rightWidth, footerBoxH, 28);
        ctx.fill();

        const isManual = data.checkinMode === 'manual_only';
        drawIcon(
            ctx,
            isManual ? 'clipboard-check' : 'qr-code',
            rightX + 28,
            footerY + 26,
            26,
            palette.textPrimary,
        );

        const lead = isManual ? 'Manual Check-In: ' : 'At the entrance: ';
        const rest = isManual
            ? 'Present your name to event staff at the check-in desk.'
            : 'Present this encrypted QR pass to event staff for instant check-in.';

        ctx.font = '700 20px system-ui, -apple-system, sans-serif';
        const leadW = ctx.measureText(lead).width;
        const textMaxW = rightWidth - 96;

        ctx.font = '500 20px system-ui, -apple-system, sans-serif';
        const fullLines = wrapTextLines(ctx, `${lead}${rest}`, textMaxW, 2);

        // First line with bold lead-in
        const firstLine = fullLines[0] ?? `${lead}${rest}`;
        ctx.fillStyle = palette.textPrimary;
        ctx.font = '700 20px system-ui, -apple-system, sans-serif';
        ctx.fillText(lead, rightX + 68, footerY + (fullLines.length > 1 ? 42 : 54));

        ctx.fillStyle = palette.textMuted;
        ctx.font = '500 20px system-ui, -apple-system, sans-serif';
        ctx.fillText(
            firstLine.slice(lead.length),
            rightX + 68 + leadW,
            footerY + (fullLines.length > 1 ? 42 : 54),
        );

        if (fullLines[1]) {
            ctx.fillText(fullLines[1], rightX + 68, footerY + 70);
        }
    }

    // Bright orange border stroke when unpaid (matches ring-2 ring-orange-500)
    if (isUnpaidOnPaidEvent) {
        ctx.strokeStyle = '#F97316';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.roundRect(4, 4, width - 8, height - 8, radius - 4);
        ctx.stroke();
    }

    ctx.restore();

    const safeEvent = data.eventName.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 28) || 'Event';
    const safeLast = (data.lastName || 'Guest').replace(/[^A-Za-z0-9_-]/g, '') || 'Guest';
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `Pass_${safeEvent}_${safeLast}.png`;
    link.click();
}
