import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { compressFileForStorage } from './compress-file-server';

async function makeLargePhotoLikePng(width: number, height: number, alpha = false): Promise<Buffer> {
  const channels = alpha ? 4 : 3;
  const raw = Buffer.alloc(width * height * channels);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * channels;
      const nx = x / width;
      const ny = y / height;
      const wave = Math.sin(nx * 14) * Math.cos(ny * 10) * 35;
      raw[i] = Math.min(255, Math.max(0, Math.round(60 + nx * 160 + wave)));
      raw[i + 1] = Math.min(255, Math.max(0, Math.round(90 + ny * 130 - wave * 0.5)));
      raw[i + 2] = Math.min(255, Math.max(0, Math.round(140 + (1 - nx) * 90 + wave * 0.7)));
      if (alpha) raw[i + 3] = x < width / 4 ? 0 : 255;
    }
  }
  return sharp(raw, { raw: { width, height, channels } }).png({ compressionLevel: 0 }).toBuffer();
}

describe('compressFileForStorage', () => {
  it('mengompres avatar menjadi WebP kecil <= 512px dan mempertahankan path tanpa ekstensi', async () => {
    const input = await makeLargePhotoLikePng(1400, 1400);
    const res = await compressFileForStorage({
      bucket: 'images',
      path: 'avatars/teachers/teacher-123',
      buffer: input,
      filename: 'foto.png',
      mimeType: 'image/png',
    });

    expect(res.compressed).toBe(true);
    expect(res.mimeType).toBe('image/webp');
    expect(res.path).toBe('avatars/teachers/teacher-123');
    expect(res.filename).toBe('foto.webp');
    expect(res.finalBytes).toBeLessThan(input.byteLength);
    expect(res.finalBytes).toBeLessThanOrEqual(60 * 1024);

    const meta = await sharp(res.buffer).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBeLessThanOrEqual(512);
    expect(meta.height).toBeLessThanOrEqual(512);
  }, 15_000);

  it('mengompres logo sekolah ke WebP dengan menjaga transparansi (alpha)', async () => {
    const input = await makeLargePhotoLikePng(1200, 1200, true);
    const res = await compressFileForStorage({
      bucket: 'images',
      path: 'school/logo',
      buffer: input,
      filename: 'logo.png',
      mimeType: 'image/png',
    });

    expect(res.compressed).toBe(true);
    expect(res.mimeType).toBe('image/webp');
    expect(res.path).toBe('school/logo');
    expect(res.finalBytes).toBeLessThanOrEqual(80 * 1024);

    const meta = await sharp(res.buffer).metadata();
    expect(meta.hasAlpha).toBe(true);
  }, 15_000);

  it('mengompres foto cover/marketplace dan mengubah ekstensi path ke .webp', async () => {
    const input = await makeLargePhotoLikePng(2000, 1500);
    const res = await compressFileForStorage({
      bucket: 'images',
      path: 'marketplace/p1/abc-produk.png',
      buffer: input,
      filename: 'produk.png',
      mimeType: 'image/png',
    });

    expect(res.compressed).toBe(true);
    expect(res.mimeType).toBe('image/webp');
    expect(res.path).toBe('marketplace/p1/abc-produk.webp');
    expect(res.finalBytes).toBeLessThan(input.byteLength);
    expect(res.finalBytes).toBeLessThanOrEqual(180 * 1024);
  }, 15_000);

  it('mengompres foto bukti SPMB menjadi JPEG mozjpeg (sesuai aturan bucket registration-files)', async () => {
    const input = await makeLargePhotoLikePng(1800, 1800);
    const res = await compressFileForStorage({
      bucket: 'registration-files',
      path: 'applications/app-1/uuid.png',
      buffer: input,
      filename: 'bukti.png',
      mimeType: 'image/png',
    });

    expect(res.compressed).toBe(true);
    expect(res.mimeType).toBe('image/jpeg');
    expect(res.path).toBe('applications/app-1/uuid.jpg');
    expect(res.buffer[0]).toBe(0xff);
    expect(res.buffer[1]).toBe(0xd8);
    expect(res.finalBytes).toBeLessThan(input.byteLength);
    expect(res.finalBytes).toBeLessThanOrEqual(180 * 1024);
  }, 15_000);

  it('mengompres PDF berisi gambar raster besar tanpa merusak header %PDF', async () => {
    const bigPng = await makeLargePhotoLikePng(2000, 1500);
    const largeJpeg = await sharp(bigPng).jpeg({ quality: 98 }).toBuffer();

    const doc = await PDFDocument.create();
    const img = await doc.embedJpg(largeJpeg);
    const page = doc.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
    const rawPdf = Buffer.from(await doc.save({ useObjectStreams: false }));

    const res = await compressFileForStorage({
      bucket: 'sop-files',
      path: 'sop-1/dokumen.pdf',
      buffer: rawPdf,
      filename: 'dokumen.pdf',
      mimeType: 'application/pdf',
    });

    expect(res.compressed).toBe(true);
    expect(res.finalBytes).toBeLessThan(rawPdf.byteLength);
    expect(res.buffer.subarray(0, 4).toString('ascii')).toBe('%PDF');

    const reloaded = await PDFDocument.load(res.buffer);
    expect(reloaded.getPageCount()).toBe(1);

    const hasImageStream = reloaded.context
      .enumerateIndirectObjects()
      .some(([, obj]) => obj instanceof PDFRawStream && obj.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'));
    expect(hasImageStream).toBe(true);
  }, 15_000);

  it('mengompres berkas DOCX dan EPUB berisi gambar besar dan menjaga mimetype EPUB tidak terkompres', async () => {
    const bigPng = await makeLargePhotoLikePng(1600, 1200);
    const docxBuffer = Buffer.from(
      zipSync({
        '[Content_Types].xml': [strToU8('<Types>' + ' '.repeat(1000) + '</Types>'), { level: 0 }],
        'word/media/image1.png': [new Uint8Array(bigPng), { level: 0 }],
      })
    );

    const docxRes = await compressFileForStorage({
      bucket: 'lms-files',
      path: 'materials/c1/modul.docx',
      buffer: docxBuffer,
      filename: 'modul.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    expect(docxRes.compressed).toBe(true);
    expect(docxRes.finalBytes).toBeLessThan(docxBuffer.byteLength);
    expect(Object.keys(unzipSync(new Uint8Array(docxRes.buffer)))).toContain('word/media/image1.png');

    const epubBuffer = Buffer.from(
      zipSync({
        mimetype: [strToU8('application/epub+zip'), { level: 0 }],
        'OEBPS/images/cover.png': [new Uint8Array(bigPng), { level: 0 }],
        'OEBPS/content.opf': [strToU8('<package>' + 'a'.repeat(500) + '</package>'), { level: 0 }],
      })
    );

    const epubRes = await compressFileForStorage({
      bucket: 'marketplace-files',
      path: 'p1/buku.epub',
      buffer: epubBuffer,
      filename: 'buku.epub',
      mimeType: 'application/epub+zip',
    });

    expect(epubRes.compressed).toBe(true);
    expect(epubRes.finalBytes).toBeLessThan(epubBuffer.byteLength);
    // Pastikan entry pertama EPUB adalah mimetype uncompressed (method = 0 / STORE)
    const compressionMethod = epubRes.buffer.readUInt16LE(8);
    const nameLen = epubRes.buffer.readUInt16LE(26);
    const firstEntryName = epubRes.buffer.subarray(30, 30 + nameLen).toString('ascii');
    expect(firstEntryName).toBe('mimetype');
    expect(compressionMethod).toBe(0);
  }, 15_000);

  it('melewatkan berkas OLE lama dan PDF rusak dengan aman tanpa melempar error', async () => {
    const oleBytes = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 1, 2, 3, 4]);
    const oleRes = await compressFileForStorage({
      bucket: 'lms-files',
      path: 'materials/c1/lama.doc',
      buffer: oleBytes,
      filename: 'lama.doc',
      mimeType: 'application/msword',
    });
    expect(oleRes.compressed).toBe(false);
    expect(oleRes.buffer).toEqual(oleBytes);

    const badPdf = Buffer.from('%PDF-broken-content');
    const pdfRes = await compressFileForStorage({
      bucket: 'sop-files',
      path: 'sop-1/rusak.pdf',
      buffer: badPdf,
      filename: 'rusak.pdf',
      mimeType: 'application/pdf',
    });
    expect(pdfRes.compressed).toBe(false);
    expect(pdfRes.buffer).toEqual(badPdf);
  });
});
