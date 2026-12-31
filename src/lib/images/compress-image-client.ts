export interface CompressedCoverResult {
  file: File;
  originalSize: number;
  wasCompressed: boolean;
}

export type ClientImagePreset = 'avatar' | 'logo' | 'cover' | 'document' | 'spmb';

interface ClientPresetConfig {
  maxDimension: number;
  targetBytes: number;
  qualities: readonly number[];
  mimeType: 'image/webp' | 'image/jpeg';
  ext: '.webp' | '.jpg';
}

const CLIENT_COVER_MAX_DIMENSION = 1600;
const CLIENT_COVER_TARGET_BYTES = 300 * 1024;
const CLIENT_COVER_QUALITIES = [0.84, 0.74, 0.64] as const;

const CLIENT_PRESETS: Record<ClientImagePreset, ClientPresetConfig> = {
  avatar: {
    maxDimension: 512,
    targetBytes: 60 * 1024,
    qualities: [0.78, 0.68, 0.58, 0.48],
    mimeType: 'image/webp',
    ext: '.webp',
  },
  logo: {
    maxDimension: 512,
    targetBytes: 80 * 1024,
    qualities: [0.84, 0.74, 0.64, 0.54],
    mimeType: 'image/webp',
    ext: '.webp',
  },
  cover: {
    maxDimension: 1200,
    targetBytes: 180 * 1024,
    qualities: [0.78, 0.68, 0.58, 0.48],
    mimeType: 'image/webp',
    ext: '.webp',
  },
  document: {
    maxDimension: 1400,
    targetBytes: 200 * 1024,
    qualities: [0.8, 0.7, 0.6, 0.5],
    mimeType: 'image/webp',
    ext: '.webp',
  },
  spmb: {
    maxDimension: 1400,
    targetBytes: 180 * 1024,
    qualities: [0.76, 0.66, 0.56, 0.46],
    mimeType: 'image/jpeg',
    ext: '.jpg',
  },
};

function replaceExt(filename: string, ext: string): string {
  const stem = filename.replace(/\.[^.]+$/, '');
  return `${stem || 'image'}${ext}`;
}

function replaceExtWithWebp(filename: string): string {
  const stem = filename.replace(/\.[^.]+$/, '');
  return `${stem || 'cover'}.webp`;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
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

/** Kompresi gambar khusus cover halaman /berita (tidak diubah). */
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
      const blob = await canvasToBlob(canvas, 'image/webp', quality);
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

/** Kompresi gambar sisi klien berdasarkan preset untuk seluruh unggahan selain /berita. */
export async function compressImageClient(
  file: File,
  preset: ClientImagePreset
): Promise<CompressedCoverResult> {
  const unchanged: CompressedCoverResult = { file, originalSize: file.size, wasCompressed: false };
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return unchanged;
  }
  if (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
    return unchanged;
  }

  const config = CLIENT_PRESETS[preset];
  let cleanup: (() => void) | null = null;
  try {
    const decoded = await decodeImage(file);
    cleanup = decoded.cleanup;
    const { width, height, draw } = decoded;
    if (!width || !height) return unchanged;

    const scale = Math.min(1, config.maxDimension / Math.max(width, height));
    if (file.type === config.mimeType && scale === 1 && file.size <= config.targetBytes) {
      return unchanged;
    }

    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return unchanged;

    if (config.mimeType === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetWidth, targetHeight);
    }
    draw(ctx, targetWidth, targetHeight);

    let bestBlob: Blob | null = null;
    for (const quality of config.qualities) {
      const blob = await canvasToBlob(canvas, config.mimeType, quality);
      if (!blob || blob.type !== config.mimeType) break;
      bestBlob = blob;
      if (blob.size <= config.targetBytes) break;
    }

    if (!bestBlob || (scale === 1 && bestBlob.size >= file.size)) {
      return unchanged;
    }

    const compressedFile = new File([bestBlob], replaceExt(file.name, config.ext), {
      type: config.mimeType,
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
