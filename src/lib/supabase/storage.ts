import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { compressFileForStorage } from '@/lib/storage/compress-file-server';
import {
  StorageBucket,
  STORAGE_BUCKET_RULES,
  FORBIDDEN_FILE_EXTENSIONS,
} from '@/types/storage.types';

/** Jenis isi berkas menurut byte awalnya (magic bytes), bukan menurut nama/MIME kiriman klien. */
export type FileKind = 'pdf' | 'jpeg' | 'png' | 'webp' | 'zip' | 'ole';

const startsWith = (b: Uint8Array, sig: number[], offset = 0) =>
  b.length >= offset + sig.length && sig.every((byte, i) => b[offset + i] === byte);

export function detectFileKind(b: Uint8Array): FileKind | null {
  if (startsWith(b, [0x25, 0x50, 0x44, 0x46])) return 'pdf'; // %PDF
  if (startsWith(b, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8)) return 'webp'; // RIFF....WEBP
  if (startsWith(b, [0x50, 0x4b, 0x03, 0x04])) return 'zip'; // docx/pptx/xlsx/epub
  if (startsWith(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return 'ole'; // doc/ppt/xls lama
  return null;
}

/** Isi berkas yang wajib cocok untuk setiap MIME yang diizinkan bucket. */
const MIME_FILE_KIND: Record<string, FileKind> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/epub+zip': 'zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'zip',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'zip',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'zip',
  'application/msword': 'ole',
  'application/vnd.ms-powerpoint': 'ole',
  'application/vnd.ms-excel': 'ole',
};

/** true bila byte awal berkas sesuai dengan MIME yang diklaim. */
export function contentMatchesMime(bytes: Uint8Array, mimeType: string): boolean {
  const expected = MIME_FILE_KIND[mimeType];
  return expected !== undefined && detectFileKind(bytes) === expected;
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validasi ekstensi, MIME type, dan batas ukuran file di sisi server
 */
export function validateFileServer(
  filename: string,
  mimeType: string,
  sizeBytes: number,
  bucket: StorageBucket
): FileValidationResult {
  const rule = STORAGE_BUCKET_RULES[bucket];
  if (!rule) {
    return { valid: false, error: 'Bucket penyimpanan tidak valid.' };
  }

  // 1. Ekstraksi ekstensi file
  const lastDotIndex = filename.lastIndexOf('.');
  if (lastDotIndex === -1) {
    return { valid: false, error: 'Berkas wajib memiliki ekstensi yang valid.' };
  }
  const extension = filename.slice(lastDotIndex).toLowerCase();

  // 2. Tolak file berbahaya (Security Guard)
  if (
    FORBIDDEN_FILE_EXTENSIONS.includes(
      extension as (typeof FORBIDDEN_FILE_EXTENSIONS)[number]
    )
  ) {
    return {
      valid: false,
      error: `Format berkas ${extension} dilarang demi keamanan sistem.`,
    };
  }

  // 3. Validasi ekstensi yang diizinkan untuk bucket
  if (!rule.allowedExtensions.includes(extension)) {
    return {
      valid: false,
      error: `Ekstensi ${extension} tidak didukung pada kategori ${bucket}. Format yang didukung: ${rule.allowedExtensions.join(', ')}.`,
    };
  }

  // 4. Validasi MIME type
  if (!rule.allowedMimeTypes.includes(mimeType)) {
    return {
      valid: false,
      error: `Tipe MIME ${mimeType} tidak didukung. Format yang diizinkan: ${rule.allowedExtensions.join(', ')}.`,
    };
  }

  // 5. Validasi batas ukuran file
  if (sizeBytes > rule.maxSizeBytes) {
    const maxMb = Math.round(rule.maxSizeBytes / (1024 * 1024));
    return {
      valid: false,
      error: `Ukuran berkas melebihi batas maksimum (${maxMb} MB).`,
    };
  }

  return { valid: true };
}

/**
 * true bila path berkas berada di folder milik baris yang sedang dibuka (mis. `<invoice_id>/`).
 * Kolom file_path bisa diisi pengguna, jadi path ini wajib dicek sebelum di-sign dengan admin
 * client; tanpanya pengguna bisa mengarahkan baris miliknya ke berkas orang lain.
 */
export function isPathInFolder(path: string, folder: string): boolean {
  const prefix = folder.endsWith('/') ? folder : `${folder}/`;
  return (
    path.startsWith(prefix) &&
    path.length > prefix.length &&
    !path.split('/').some((part) => part === '' || part === '.' || part === '..')
  );
}

/**
 * Pembuatan Signed URL berumur pendek untuk akses file privat (default 5 menit / 300 detik)
 */
export async function createSignedUrl(
  bucket: StorageBucket,
  path: string,
  expiresInSeconds: number = 300
): Promise<string> {
  const serverSupabase = await createClient();
  const { data, error } = await serverSupabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new Error(
      `Gagal menghasilkan tautan aman untuk berkas: ${error?.message || 'Akses ditolak.'}`
    );
  }

  return data.signedUrl;
}

/**
 * Generator Signed URL menggunakan Admin Client untuk proses server latar belakang
 */
export async function createAdminSignedUrl(
  bucket: StorageBucket,
  path: string,
  expiresInSeconds: number = 300
): Promise<string> {
  const adminSupabase = createAdminClient();
  const { data, error } = await adminSupabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new Error(
      `Gagal menghasilkan tautan aman admin: ${error?.message || 'Akses ditolak.'}`
    );
  }

  return data.signedUrl;
}

/**
 * Unggah berkas ke Storage Bucket dengan validasi server
 */
export async function uploadStorageFile(
  bucket: StorageBucket,
  path: string,
  fileBody: ArrayBuffer | Buffer,
  filename: string,
  mimeType: string,
  sizeBytes: number,
  /**
   * upsert: timpa berkas di path yang sama (path tetap seperti avatar/logo).
   * skipCompression: lewati kompresi otomatis (dipakai khusus cover /berita yang sudah dikompres).
   * cacheControl: durasi cache CDN (detik) untuk menghemat egress Supabase Storage.
   */
  options: { upsert?: boolean; skipCompression?: boolean; cacheControl?: string } = {}
): Promise<{ path: string; publicUrl?: string }> {
  // 1. Validasi server: nama/MIME/ukuran, lalu isi berkas (MIME dari klien bisa dipalsukan)
  const validation = validateFileServer(filename, mimeType, sizeBytes, bucket);
  if (!validation.valid) {
    throw new Error(validation.error);
  }
  const bytes = fileBody instanceof Uint8Array ? fileBody : new Uint8Array(fileBody);
  if (!contentMatchesMime(bytes.subarray(0, 16), mimeType)) {
    throw new Error('Isi berkas tidak sesuai dengan formatnya. Pastikan berkas tidak rusak atau diganti ekstensinya.');
  }

  // 2. Kompresi otomatis agar hemat ruang & egress Supabase Storage (kecuali /berita)
  let finalPath = path;
  let finalMimeType = mimeType;
  let finalBody: ArrayBuffer | Buffer = fileBody;
  if (!options.skipCompression) {
    const optimized = await compressFileForStorage({
      bucket,
      path,
      buffer: Buffer.from(bytes),
      filename,
      mimeType,
    });
    finalPath = optimized.path;
    finalMimeType = optimized.mimeType;
    finalBody = optimized.buffer;
  }

  // 3. Eksekusi upload via admin client dengan header cacheControl hemat egress
  const cacheControl = options.cacheControl ?? (bucket === 'images' ? '31536000' : '86400');
  const adminSupabase = createAdminClient();
  const { error } = await adminSupabase.storage.from(bucket).upload(finalPath, finalBody, {
    contentType: finalMimeType,
    upsert: options.upsert ?? false,
    cacheControl,
  });

  if (error) {
    throw new Error(`Gagal mengunggah berkas ke ${bucket}: ${error.message}`);
  }

  // 4. Jika bucket publik (images), dapatkan public URL
  if (bucket === 'images') {
    const { data } = adminSupabase.storage.from(bucket).getPublicUrl(finalPath);
    return { path: finalPath, publicUrl: data.publicUrl };
  }

  return { path: finalPath };
}

/**
 * Hapus berkas dari Storage Bucket
 */
export async function deleteStorageFile(
  bucket: StorageBucket,
  path: string
): Promise<void> {
  const adminSupabase = createAdminClient();
  const { error } = await adminSupabase.storage.from(bucket).remove([path]);
  if (error) {
    throw new Error(`Gagal menghapus berkas dari ${bucket}: ${error.message}`);
  }
}
