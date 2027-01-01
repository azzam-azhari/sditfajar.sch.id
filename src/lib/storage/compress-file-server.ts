import { inflateSync } from 'zlib';
import sharp from 'sharp';
import { PDFDocument, PDFName, PDFNumber, PDFRawStream } from 'pdf-lib';
import { unzipSync, zipSync, type Zippable } from 'fflate';
import type { StorageBucket } from '@/types/storage.types';

export interface CompressFileInput {
  bucket: StorageBucket;
  path: string;
  buffer: Buffer | Uint8Array;
  filename: string;
  mimeType: string;
}

export interface CompressFileResult {
  buffer: Buffer;
  path: string;
  filename: string;
  mimeType: string;
  compressed: boolean;
  originalBytes: number;
  finalBytes: number;
}

interface ImageProfile {
  format: 'webp' | 'jpeg';
  mimeType: 'image/webp' | 'image/jpeg';
  ext: '.webp' | '.jpg';
  maxDimension: number;
  targetBytes: number;
  qualities: readonly number[];
  alphaQuality?: number;
}

const MAX_INPUT_PIXELS = 40_000_000;
const PDF_IMAGE_MAX_DIMENSION = 1400;
const PDF_IMAGE_QUALITY = 68;
const PDF_MIN_IMAGE_BYTES = 60 * 1024;
const PDF_MAX_RAW_PIXELS = 25_000_000;

const ZIP_MAX_ENTRIES = 2000;
const ZIP_MAX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024;
const ZIP_IMAGE_MAX_DIMENSION = 1400;
const ZIP_MIN_IMAGE_BYTES = 40 * 1024;

const ALREADY_COMPRESSED_EXTS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.mp3',
  '.mp4',
  '.woff',
  '.woff2',
]);

const ZIP_DOCUMENT_EXTS = new Set(['.docx', '.pptx', '.xlsx', '.epub']);
const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp)$/i;

function getExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

function replaceImageExtension(target: string, newExt: '.webp' | '.jpg'): string {
  return IMAGE_EXT_REGEX.test(target) ? target.replace(IMAGE_EXT_REGEX, newExt) : target;
}

function resolveImageProfile(bucket: StorageBucket, path: string): ImageProfile {
  if (bucket === 'images' && path.startsWith('avatars/')) {
    return {
      format: 'webp',
      mimeType: 'image/webp',
      ext: '.webp',
      maxDimension: 512,
      targetBytes: 60 * 1024,
      qualities: [78, 68, 58, 48],
    };
  }
  if (bucket === 'images' && path.startsWith('school/')) {
    return {
      format: 'webp',
      mimeType: 'image/webp',
      ext: '.webp',
      maxDimension: 512,
      targetBytes: 80 * 1024,
      qualities: [84, 74, 64, 54],
      alphaQuality: 90,
    };
  }
  if (bucket === 'images') {
    return {
      format: 'webp',
      mimeType: 'image/webp',
      ext: '.webp',
      maxDimension: 1200,
      targetBytes: 180 * 1024,
      qualities: [78, 68, 58, 48],
    };
  }
  if (bucket === 'achievement-photos') {
    return {
      format: 'webp',
      mimeType: 'image/webp',
      ext: '.webp',
      maxDimension: 1280,
      targetBytes: 180 * 1024,
      qualities: [78, 68, 58, 48],
    };
  }
  if (bucket === 'teacher-attendance-photos') {
    return {
      format: 'webp',
      mimeType: 'image/webp',
      ext: '.webp',
      maxDimension: 720,
      targetBytes: 70 * 1024,
      qualities: [72, 62, 52, 42],
    };
  }
  if (bucket === 'registration-files') {
    return {
      format: 'jpeg',
      mimeType: 'image/jpeg',
      ext: '.jpg',
      maxDimension: 1400,
      targetBytes: 180 * 1024,
      qualities: [76, 66, 56, 46],
    };
  }
  return {
    format: 'webp',
    mimeType: 'image/webp',
    ext: '.webp',
    maxDimension: 1400,
    targetBytes: 200 * 1024,
    qualities: [80, 70, 60, 50],
  };
}

async function compressImageBuffer(
  input: Buffer,
  profile: ImageProfile
): Promise<{ buffer: Buffer; mimeType: string; ext: '.webp' | '.jpg'; compressed: boolean }> {
  const meta = await sharp(input, { failOn: 'none', limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  const matchesFormat =
    (profile.format === 'webp' && meta.format === 'webp') ||
    (profile.format === 'jpeg' && meta.format === 'jpeg');
  const withinBounds =
    typeof meta.width === 'number' &&
    typeof meta.height === 'number' &&
    meta.width <= profile.maxDimension &&
    meta.height <= profile.maxDimension;
  const noMetadataToStrip = !meta.exif && (!meta.orientation || meta.orientation === 1);

  if (matchesFormat && withinBounds && input.byteLength <= profile.targetBytes && noMetadataToStrip) {
    return {
      buffer: input,
      mimeType: profile.mimeType,
      ext: profile.ext,
      compressed: false,
    };
  }

  let lastBuffer: Buffer | null = null;
  for (const quality of profile.qualities) {
    let pipeline = sharp(input, { failOn: 'none', limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize(profile.maxDimension, profile.maxDimension, {
        fit: 'inside',
        withoutEnlargement: true,
      });

    if (profile.format === 'webp') {
      pipeline = pipeline.webp({
        quality,
        effort: 4,
        ...(profile.alphaQuality ? { alphaQuality: profile.alphaQuality } : {}),
      });
    } else {
      if (meta.hasAlpha) {
        pipeline = pipeline.flatten({ background: { r: 255, g: 255, b: 255 } });
      }
      pipeline = pipeline.jpeg({ quality, mozjpeg: true, progressive: true });
    }

    const out = await pipeline.toBuffer();
    lastBuffer = out;
    if (out.byteLength <= profile.targetBytes) {
      break;
    }
  }

  if (!lastBuffer) {
    return {
      buffer: input,
      mimeType: meta.format === 'png' ? 'image/png' : profile.mimeType,
      ext: meta.format === 'png' ? '.jpg' : profile.ext,
      compressed: false,
    };
  }

  if (matchesFormat && withinBounds && lastBuffer.byteLength >= input.byteLength) {
    return {
      buffer: input,
      mimeType: profile.mimeType,
      ext: profile.ext,
      compressed: false,
    };
  }

  return {
    buffer: lastBuffer,
    mimeType: profile.mimeType,
    ext: profile.ext,
    compressed: lastBuffer.byteLength < input.byteLength || !matchesFormat,
  };
}

function getNumericDictEntry(stream: PDFRawStream, key: string): number | null {
  const val = stream.dict.get(PDFName.of(key));
  return val instanceof PDFNumber ? val.asNumber() : null;
}

function isPdfHeader(buf: Buffer): boolean {
  return buf.byteLength >= 4 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46;
}

function isZipHeader(buf: Buffer): boolean {
  return buf.byteLength >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
}

async function compressPdfBuffer(input: Buffer): Promise<{ buffer: Buffer; compressed: boolean }> {
  try {
    const pdfDoc = await PDFDocument.load(input, {
      updateMetadata: false,
      throwOnInvalidObject: false,
    });

    const subtypeName = PDFName.of('Subtype');
    const imageName = PDFName.of('Image');
    const filterName = PDFName.of('Filter');
    const dctName = PDFName.of('DCTDecode');
    const flateName = PDFName.of('FlateDecode');
    const colorSpaceName = PDFName.of('ColorSpace');
    const deviceRgbName = PDFName.of('DeviceRGB');
    const deviceGrayName = PDFName.of('DeviceGray');
    const widthName = PDFName.of('Width');
    const heightName = PDFName.of('Height');
    const bpcName = PDFName.of('BitsPerComponent');
    const lengthName = PDFName.of('Length');

    for (const [ref, obj] of pdfDoc.context.enumerateIndirectObjects()) {
      if (!(obj instanceof PDFRawStream)) continue;
      const dict = obj.dict;
      if (dict.get(subtypeName) !== imageName) continue;

      if (
        dict.has(PDFName.of('SMask')) ||
        dict.has(PDFName.of('Mask')) ||
        dict.has(PDFName.of('ImageMask')) ||
        dict.has(PDFName.of('Decode')) ||
        dict.has(PDFName.of('DecodeParms'))
      ) {
        continue;
      }

      const cs = dict.get(colorSpaceName);
      if (cs !== deviceRgbName && cs !== deviceGrayName) continue;

      const filter = dict.get(filterName);
      const width = getNumericDictEntry(obj, 'Width');
      const height = getNumericDictEntry(obj, 'Height');
      const bpc = getNumericDictEntry(obj, 'BitsPerComponent') ?? 8;
      const raw = obj.getContents();

      if (!width || !height || width <= 0 || height <= 0 || bpc !== 8) continue;
      if (width * height > PDF_MAX_RAW_PIXELS) continue;
      if (raw.byteLength < PDF_MIN_IMAGE_BYTES && Math.max(width, height) <= PDF_IMAGE_MAX_DIMENSION) {
        continue;
      }

      try {
        if (filter === dctName) {
          const { data, info } = await sharp(Buffer.from(raw), {
            failOn: 'none',
            limitInputPixels: MAX_INPUT_PIXELS,
          })
            .resize(PDF_IMAGE_MAX_DIMENSION, PDF_IMAGE_MAX_DIMENSION, {
              fit: 'inside',
              withoutEnlargement: true,
            })
            .jpeg({ quality: PDF_IMAGE_QUALITY, mozjpeg: true })
            .toBuffer({ resolveWithObject: true });

          if (data.byteLength < raw.byteLength * 0.92) {
            const newDict = dict.clone(pdfDoc.context);
            newDict.set(widthName, PDFNumber.of(info.width));
            newDict.set(heightName, PDFNumber.of(info.height));
            newDict.set(lengthName, PDFNumber.of(data.byteLength));
            newDict.set(filterName, dctName);
            newDict.set(bpcName, PDFNumber.of(8));
            newDict.set(colorSpaceName, info.channels === 1 ? deviceGrayName : deviceRgbName);
            pdfDoc.context.assign(ref, PDFRawStream.of(newDict, new Uint8Array(data)));
          }
        } else if (filter === flateName) {
          const expectedChannels = cs === deviceGrayName ? 1 : 3;
          const inflated = inflateSync(Buffer.from(raw));
          if (inflated.byteLength !== width * height * expectedChannels) continue;

          const { data, info } = await sharp(inflated, {
            raw: { width, height, channels: expectedChannels },
          })
            .resize(PDF_IMAGE_MAX_DIMENSION, PDF_IMAGE_MAX_DIMENSION, {
              fit: 'inside',
              withoutEnlargement: true,
            })
            .jpeg({ quality: PDF_IMAGE_QUALITY, mozjpeg: true })
            .toBuffer({ resolveWithObject: true });

          if (data.byteLength < raw.byteLength * 0.9) {
            const newDict = dict.clone(pdfDoc.context);
            newDict.set(widthName, PDFNumber.of(info.width));
            newDict.set(heightName, PDFNumber.of(info.height));
            newDict.set(lengthName, PDFNumber.of(data.byteLength));
            newDict.set(filterName, dctName);
            newDict.set(bpcName, PDFNumber.of(8));
            newDict.set(colorSpaceName, info.channels === 1 ? deviceGrayName : deviceRgbName);
            pdfDoc.context.assign(ref, PDFRawStream.of(newDict, new Uint8Array(data)));
          }
        }
      } catch {
        // Lewati gambar tertanam yang gagal didecode tanpa merusak PDF.
      }
    }

    const saved = await pdfDoc.save({
      useObjectStreams: true,
      addDefaultPage: false,
      updateFieldAppearances: false,
    });
    const outBuf = Buffer.from(saved);

    if (outBuf.byteLength < input.byteLength && isPdfHeader(outBuf)) {
      return { buffer: outBuf, compressed: true };
    }
    return { buffer: input, compressed: false };
  } catch {
    // PDF terenkripsi / password-protected / rusak tetap dilewatkan aman.
    return { buffer: input, compressed: false };
  }
}

async function compressEmbeddedZipImage(
  name: string,
  data: Uint8Array<ArrayBuffer>
): Promise<Uint8Array<ArrayBuffer>> {
  if (data.byteLength < ZIP_MIN_IMAGE_BYTES) return data;
  const ext = getExt(name);
  try {
    const base = sharp(Buffer.from(data), {
      failOn: 'none',
      limitInputPixels: MAX_INPUT_PIXELS,
    }).resize(ZIP_IMAGE_MAX_DIMENSION, ZIP_IMAGE_MAX_DIMENSION, {
      fit: 'inside',
      withoutEnlargement: true,
    });

    const out =
      ext === '.png'
        ? await base.png({ compressionLevel: 9, palette: true, quality: 80, effort: 4 }).toBuffer()
        : ext === '.webp'
          ? await base.webp({ quality: 72, effort: 4 }).toBuffer()
          : await base.jpeg({ quality: 72, mozjpeg: true }).toBuffer();

    return out.byteLength < data.byteLength ? new Uint8Array(out) : data;
  } catch {
    return data;
  }
}

async function compressZipDocumentBuffer(
  input: Buffer,
  ext: string
): Promise<{ buffer: Buffer; compressed: boolean }> {
  try {
    let entryCount = 0;
    let totalUncompressed = 0;
    let abortedByLimit = false;

    const entries = unzipSync(new Uint8Array(input), {
      filter(file) {
        entryCount += 1;
        totalUncompressed += file.originalSize;
        if (entryCount > ZIP_MAX_ENTRIES || totalUncompressed > ZIP_MAX_UNCOMPRESSED_BYTES) {
          abortedByLimit = true;
          return false;
        }
        return true;
      },
    });

    if (abortedByLimit) {
      return { buffer: input, compressed: false };
    }

    const zippable: Zippable = {};
    const names = Object.keys(entries);

    // Spesifikasi EPUB OCF mewajibkan entri `mimetype` berada paling awal & tanpa kompresi (STORE).
    if (ext === '.epub' && 'mimetype' in entries) {
      zippable.mimetype = [entries.mimetype, { level: 0 }];
    }

    for (const name of names) {
      if (ext === '.epub' && name === 'mimetype') continue;
      let bytes = entries[name];
      const entryExt = getExt(name);

      if (IMAGE_EXT_REGEX.test(name)) {
        bytes = await compressEmbeddedZipImage(name, bytes);
      }

      const level = ALREADY_COMPRESSED_EXTS.has(entryExt) ? 0 : 9;
      zippable[name] = [bytes, { level }];
    }

    const zipped = Buffer.from(zipSync(zippable));
    if (zipped.byteLength < input.byteLength && isZipHeader(zipped)) {
      return { buffer: zipped, compressed: true };
    }
    return { buffer: input, compressed: false };
  } catch {
    return { buffer: input, compressed: false };
  }
}

export async function compressFileForStorage(
  input: CompressFileInput
): Promise<CompressFileResult> {
  const originalBuffer = Buffer.isBuffer(input.buffer) ? input.buffer : Buffer.from(input.buffer);
  const originalBytes = originalBuffer.byteLength;
  const unchanged: CompressFileResult = {
    buffer: originalBuffer,
    path: input.path,
    filename: input.filename,
    mimeType: input.mimeType,
    compressed: false,
    originalBytes,
    finalBytes: originalBytes,
  };

  if (originalBytes === 0) return unchanged;

  try {
    if (input.mimeType.startsWith('image/')) {
      const profile = resolveImageProfile(input.bucket, input.path);
      const res = await compressImageBuffer(originalBuffer, profile);
      const nextPath = replaceImageExtension(input.path, res.ext);
      const nextFilename = replaceImageExtension(input.filename, res.ext);
      return {
        buffer: res.buffer,
        path: nextPath,
        filename: nextFilename,
        mimeType: res.mimeType,
        compressed: res.compressed,
        originalBytes,
        finalBytes: res.buffer.byteLength,
      };
    }

    if (input.mimeType === 'application/pdf') {
      const res = await compressPdfBuffer(originalBuffer);
      return {
        ...unchanged,
        buffer: res.buffer,
        compressed: res.compressed,
        finalBytes: res.buffer.byteLength,
      };
    }

    const ext = getExt(input.filename) || getExt(input.path);
    if (ZIP_DOCUMENT_EXTS.has(ext)) {
      const res = await compressZipDocumentBuffer(originalBuffer, ext);
      return {
        ...unchanged,
        buffer: res.buffer,
        compressed: res.compressed,
        finalBytes: res.buffer.byteLength,
      };
    }

    return unchanged;
  } catch {
    return unchanged;
  }
}
