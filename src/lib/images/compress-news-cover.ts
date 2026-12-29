import sharp from 'sharp';

export const NEWS_COVER_MAX_DIMENSION = 1600;
export const NEWS_COVER_TARGET_BYTES = 300 * 1024;
export const NEWS_COVER_QUALITIES = [82, 72, 62, 52] as const;
export const NEWS_COVER_MAX_INPUT_PIXELS = 40_000_000;

export function toWebpFilename(filename: string): string {
  const stem = filename
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^[._]+|[._]+$/g, '');
  return `${stem || 'cover'}.webp`;
}

export async function compressNewsCoverBuffer(
  input: Buffer | Uint8Array
): Promise<{ buffer: Buffer; mimeType: 'image/webp'; compressed: boolean }> {
  const inputBuffer = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const meta = await sharp(inputBuffer, {
    failOn: 'none',
    limitInputPixels: NEWS_COVER_MAX_INPUT_PIXELS,
  }).metadata();

  const isAlreadyOptimal =
    meta.format === 'webp' &&
    typeof meta.width === 'number' &&
    typeof meta.height === 'number' &&
    meta.width <= NEWS_COVER_MAX_DIMENSION &&
    meta.height <= NEWS_COVER_MAX_DIMENSION &&
    inputBuffer.byteLength <= NEWS_COVER_TARGET_BYTES &&
    !meta.exif &&
    (!meta.orientation || meta.orientation === 1);

  if (isAlreadyOptimal) {
    return { buffer: inputBuffer, mimeType: 'image/webp', compressed: false };
  }

  let lastBuffer: Buffer | null = null;
  for (const quality of NEWS_COVER_QUALITIES) {
    const out = await sharp(inputBuffer, {
      failOn: 'none',
      limitInputPixels: NEWS_COVER_MAX_INPUT_PIXELS,
    })
      .rotate()
      .resize(NEWS_COVER_MAX_DIMENSION, NEWS_COVER_MAX_DIMENSION, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality, effort: 4 })
      .toBuffer();

    lastBuffer = out;
    if (out.byteLength <= NEWS_COVER_TARGET_BYTES) {
      return { buffer: out, mimeType: 'image/webp', compressed: true };
    }
  }

  return { buffer: lastBuffer!, mimeType: 'image/webp', compressed: true };
}
