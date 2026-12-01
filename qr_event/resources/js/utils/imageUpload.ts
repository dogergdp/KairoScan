/**
 * Compress and resize large banner images client-side before upload so high-resolution
 * photos stay crisp (up to 1600px wide) while fitting well within PHP's default 2MB upload limit.
 */
export async function optimizeBannerImage(
    file: File,
    maxWidth = 1600,
    maxBytes = 1.4 * 1024 * 1024,
): Promise<File> {
    if (!file.type.startsWith('image/')) {
        return file;
    }

    // Small JPEG/PNG/WebP images don't need re-encoding
    if (file.size <= maxBytes && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        return file;
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
    });

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Failed to load image'));
        image.src = dataUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
        return file;
    }

    ctx.drawImage(img, 0, 0, width, height);

    const qualities = [0.85, 0.72, 0.6];
    let blob: Blob | null = null;

    for (const quality of qualities) {
        blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/jpeg', quality),
        );
        if (blob && blob.size <= maxBytes) {
            break;
        }
    }

    if (!blob) {
        return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'banner';
    return new File([blob], `${baseName}.jpg`, {
        type: 'image/jpeg',
        lastModified: Date.now(),
    });
}
