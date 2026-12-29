import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import {
  compressNewsCoverBuffer,
  NEWS_COVER_TARGET_BYTES,
  toWebpFilename,
} from './compress-news-cover';

function createGradientNoiseRaw(width: number, height: number): Buffer {
  const raw = Buffer.allocUnsafe(width * height * 3);
  let seed = 123456789;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const noise = seed & 0x3f;
      const idx = (y * width + x) * 3;
      raw[idx] = Math.min(255, Math.floor((x / width) * 200) + noise);
      raw[idx + 1] = Math.min(255, Math.floor((y / height) * 200) + ((noise >> 1) & 0x1f));
      raw[idx + 2] = Math.min(255, Math.floor(((x + y) / (width + height)) * 180) + (noise & 0x1f));
    }
  }
  return raw;
}

describe('compress-news-cover', () => {
  it('mengompres PNG resolusi tinggi menjadi WebP <= 1600px dan <= 300 KB', async () => {
    const raw = createGradientNoiseRaw(2400, 1800);
    const pngBuffer = await sharp(raw, { raw: { width: 2400, height: 1800, channels: 3 } })
      .png()
      .toBuffer();

    const result = await compressNewsCoverBuffer(pngBuffer);
    const meta = await sharp(result.buffer).metadata();

    expect(result.mimeType).toBe('image/webp');
    expect(result.compressed).toBe(true);
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(1600);
    expect(meta.height).toBe(1200);
    expect(result.buffer.byteLength).toBeLessThan(pngBuffer.byteLength);
    expect(result.buffer.byteLength).toBeLessThanOrEqual(NEWS_COVER_TARGET_BYTES);
  });

  it('mengonversi JPEG kecil menjadi WebP tanpa memperbesar dimensi', async () => {
    const jpgBuffer = await sharp({
      create: { width: 800, height: 500, channels: 3, background: { r: 22, g: 163, b: 74 } },
    })
      .jpeg({ quality: 90 })
      .toBuffer();

    const result = await compressNewsCoverBuffer(jpgBuffer);
    const meta = await sharp(result.buffer).metadata();

    expect(result.mimeType).toBe('image/webp');
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(800);
    expect(meta.height).toBe(500);
  });

  it('melewati re-encode untuk WebP yang sudah optimal tanpa EXIF', async () => {
    const webpBuffer = await sharp({
      create: { width: 1200, height: 800, channels: 3, background: { r: 15, g: 118, b: 110 } },
    })
      .webp({ quality: 80 })
      .toBuffer();

    expect(webpBuffer.byteLength).toBeLessThanOrEqual(NEWS_COVER_TARGET_BYTES);

    const result = await compressNewsCoverBuffer(webpBuffer);
    expect(result.compressed).toBe(false);
    expect(result.mimeType).toBe('image/webp');
    expect(result.buffer.equals(webpBuffer)).toBe(true);
  });

  it('menormalisasi nama berkas menjadi ekstensi .webp yang aman', () => {
    expect(toWebpFilename('Foto Kegiatan!.JPG')).toBe('Foto_Kegiatan.webp');
    expect(toWebpFilename('berita.2026.final.png')).toBe('berita.2026.final.webp');
    expect(toWebpFilename('..png')).toBe('cover.webp');
    expect(toWebpFilename('cover')).toBe('cover.webp');
    expect(toWebpFilename('___')).toBe('cover.webp');
  });
});
