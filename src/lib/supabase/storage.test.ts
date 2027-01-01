import { describe, expect, it } from 'vitest';
import { contentMatchesMime, detectFileKind, isPathInFolder, validateFileServer } from './storage';

const MB = 1024 * 1024;

describe('validateFileServer', () => {
  it('menerima gambar JPG kecil di bucket images', () => {
    expect(validateFileServer('logo.jpg', 'image/jpeg', 200_000, 'images').valid).toBe(true);
  });

  it('menolak berkas tanpa ekstensi', () => {
    expect(validateFileServer('logo', 'image/png', 1000, 'images').valid).toBe(false);
  });

  it('menolak ekstensi berbahaya walau MIME disamarkan', () => {
    expect(validateFileServer('virus.exe', 'image/png', 1000, 'images').valid).toBe(false);
  });

  it('menolak MIME yang tidak sesuai bucket', () => {
    expect(validateFileServer('bukti.pdf', 'application/pdf', 1000, 'images').valid).toBe(false);
  });

  it('menerima PDF bukti transfer dan menolak yang > 5 MB', () => {
    expect(validateFileServer('bukti.pdf', 'application/pdf', 1 * MB, 'payment-files').valid).toBe(true);
    expect(validateFileServer('bukti.pdf', 'application/pdf', 6 * MB, 'payment-files').valid).toBe(false);
  });

  it('menerima PDF SOP <= 10 MB dan menolak non-PDF atau > 10 MB', () => {
    expect(validateFileServer('sop-ks-001.pdf', 'application/pdf', 2 * MB, 'sop-files').valid).toBe(true);
    expect(validateFileServer('sop-ks-001.pdf', 'application/pdf', 11 * MB, 'sop-files').valid).toBe(false);
    expect(validateFileServer('sop-ks-001.png', 'image/png', 1 * MB, 'sop-files').valid).toBe(false);
  });

  it('menerima foto selfie presensi guru <= 3 MB dan menolak PDF atau > 3 MB', () => {
    expect(validateFileServer('selfie.webp', 'image/webp', 80_000, 'teacher-attendance-photos').valid).toBe(true);
    expect(validateFileServer('selfie.jpg', 'image/jpeg', 2 * MB, 'teacher-attendance-photos').valid).toBe(true);
    expect(validateFileServer('selfie.jpg', 'image/jpeg', 4 * MB, 'teacher-attendance-photos').valid).toBe(false);
    expect(validateFileServer('dok.pdf', 'application/pdf', 200_000, 'teacher-attendance-photos').valid).toBe(false);
  });
});

describe('isPathInFolder', () => {
  it('menerima berkas di dalam folder pemilik', () => {
    expect(isPathInFolder('inv-1/abc-bukti.pdf', 'inv-1')).toBe(true);
    expect(isPathInFolder('submissions/a1/s1/x.pdf', 'submissions/a1/s1')).toBe(true);
  });

  it('menolak folder lain, awalan yang mirip, dan folder kosong', () => {
    expect(isPathInFolder('inv-2/abc.pdf', 'inv-1')).toBe(false);
    expect(isPathInFolder('inv-10/abc.pdf', 'inv-1')).toBe(false);
    expect(isPathInFolder('inv-1/', 'inv-1')).toBe(false);
  });

  it('menolak path traversal dan segmen kosong', () => {
    expect(isPathInFolder('inv-1/../inv-2/abc.pdf', 'inv-1')).toBe(false);
    expect(isPathInFolder('inv-1//abc.pdf', 'inv-1')).toBe(false);
    expect(isPathInFolder('inv-1/./abc.pdf', 'inv-1')).toBe(false);
  });
});

describe('contentMatchesMime', () => {
  const bytes = (...b: number[]) => new Uint8Array(b);
  const PDF = bytes(0x25, 0x50, 0x44, 0x46, 0x2d);
  const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  const WEBP = bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50);
  const ZIP = bytes(0x50, 0x4b, 0x03, 0x04);

  it('mengenali jenis berkas dari byte awal', () => {
    expect(detectFileKind(PDF)).toBe('pdf');
    expect(detectFileKind(WEBP)).toBe('webp');
    expect(detectFileKind(bytes(0x4d, 0x5a))).toBeNull(); // executable Windows
  });

  it('menerima isi yang cocok dengan MIME', () => {
    expect(contentMatchesMime(PDF, 'application/pdf')).toBe(true);
    expect(contentMatchesMime(PNG, 'image/png')).toBe(true);
    expect(contentMatchesMime(ZIP, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe(true);
  });

  it('menolak isi yang tidak cocok atau MIME yang tidak dikenal', () => {
    expect(contentMatchesMime(PNG, 'application/pdf')).toBe(false);
    expect(contentMatchesMime(bytes(0x3c, 0x73, 0x76, 0x67), 'image/png')).toBe(false); // <svg disamarkan
    expect(contentMatchesMime(PDF, 'text/html')).toBe(false);
  });
});
