export interface CompressedCoverResult {
  file: File;
  originalSize: number;
  wasCompressed: boolean;
}

const CLIENT_COVER_MAX_DIMENSION = 1600;
const CLIENT_COVER_TARGET_BYTES = 300 * 1024;
const CLIENT_COVER_QUALITIES = [0.84, 0.74, 0.64] as const;

function replaceExtWithWebp(filename: string): string {
  const stem = filename.replace(/\.[^.]+$/, '');
  return `${stem || 'cover'}.webp`;
}

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/webp', quality);
  });
}

async function decodeImage(
  file: File
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; cleanup: () => void }> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal memuat gambar di browser.'));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export async function compressNewsCoverClient(file: File): Promise<CompressedCoverResult> {
  const unchanged: CompressedCoverResult = { file, originalSize: file.size, wasCompressed: false };
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return unchanged;
  }

  let cleanup: (() => void) | null = null;
  try {
    const decoded = await decodeImage(file);
    cleanup = decoded.cleanup;
    const { width, height, draw } = decoded;
    if (!width || !height) return unchanged;

    const scale = Math.min(1, CLIENT_COVER_MAX_DIMENSION / Math.max(width, height));
    if (file.type === 'image/webp' && scale === 1 && file.size <= CLIENT_COVER_TARGET_BYTES) {
      return unchanged;
    }

    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return unchanged;

    draw(ctx, targetWidth, targetHeight);

    let bestBlob: Blob | null = null;
    for (const quality of CLIENT_COVER_QUALITIES) {
      const blob = await canvasToWebpBlob(canvas, quality);
      if (!blob || blob.type !== 'image/webp') break;
      bestBlob = blob;
      if (blob.size <= CLIENT_COVER_TARGET_BYTES) break;
    }

    if (!bestBlob || (scale === 1 && bestBlob.size >= file.size)) {
      return unchanged;
    }

    const compressedFile = new File([bestBlob], replaceExtWithWebp(file.name), {
      type: 'image/webp',
      lastModified: Date.now(),
    });
    return {
      file: compressedFile,
      originalSize: file.size,
      wasCompressed: compressedFile.size < file.size,
    };
  } catch {
    return unchanged;
  } finally {
    cleanup?.();
  }
}
