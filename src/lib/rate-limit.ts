import 'server-only';
import { headers } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';
import type { ActionError } from '@/types/action.types';

/** Batas frekuensi per aksi. Ubah di sini agar seluruh aplikasi konsisten. */
export const RATE_LIMITS = {
  spmbSubmit: { max: 5, windowSeconds: 60 * 60 }, // 5 pendaftaran / jam / IP
  spmbStatus: { max: 20, windowSeconds: 15 * 60 }, // 20 cek status / 15 menit / IP
  paymentProof: { max: 10, windowSeconds: 60 * 60 }, // 10 unggahan bukti / jam / wali
  assignmentSubmit: { max: 30, windowSeconds: 60 * 60 }, // 30 pengumpulan / jam / murid
  leaveRequest: { max: 10, windowSeconds: 60 * 60 }, // 10 pengajuan perizinan / jam / guru
  attendanceCorrection: { max: 15, windowSeconds: 60 * 60 }, // 15 pengajuan koreksi absen / jam / guru
  teacherAttendancePhoto: { max: 30, windowSeconds: 60 * 60 }, // 30 unggahan foto presensi / jam / guru
  attendanceLocationWrite: { max: 30, windowSeconds: 60 * 60 }, // 30 ubah lokasi absensi / jam / admin
  forcedPasswordChange: { max: 5, windowSeconds: 15 * 60 }, // 5 ganti password wajib / 15 menit / akun
  avatarUpload: { max: 15, windowSeconds: 60 * 60 }, // 15 unggahan foto profil / jam / akun
  newsWrite: { max: 30, windowSeconds: 60 * 60 }, // 30 simpan berita / jam / akun
  achievementUpload: { max: 30, windowSeconds: 60 * 60 }, // 30 unggahan foto prestasi / jam / akun
  sopUpload: { max: 20, windowSeconds: 60 * 60 }, // 20 unggahan lampiran PDF SOP / jam / akun
  extracurricularWrite: { max: 30, windowSeconds: 60 * 60 }, // 30 simpan ekstrakurikuler / jam / akun
  dutyScheduleWrite: { max: 60, windowSeconds: 60 * 60 }, // 60 simpan jadwal piket / jam / akun
  meetingWrite: { max: 60, windowSeconds: 60 * 60 }, // 60 simpan data rapat / jam / akun
  guestBookWrite: { max: 120, windowSeconds: 60 * 60 }, // 120 simpan buku tamu / jam / akun
  cooperativeWrite: { max: 120, windowSeconds: 60 * 60 }, // 120 transaksi kasir / jam / akun
  kahootWrite: { max: 120, windowSeconds: 60 * 60 }, // 120 aksi host kahoot / jam / akun
  kahootPlay: { max: 180, windowSeconds: 15 * 60 }, // 180 request main kahoot / 15 menit / IP
  excelImport: { max: 20, windowSeconds: 60 * 60 }, // 20 validasi/impor Excel / jam / akun
  lmsUpload: { max: 40, windowSeconds: 60 * 60 }, // 40 unggahan berkas LMS / jam / guru
  managementUpload: { max: 30, windowSeconds: 60 * 60 }, // 30 unggahan foto manajemen / jam / admin
  schoolLogoUpload: { max: 15, windowSeconds: 60 * 60 }, // 15 unggahan logo sekolah / jam / admin & super admin
  qrAttendanceScan: { max: 1200, windowSeconds: 60 * 60 }, // 1200 scan QR / jam / petugas gerbang
  idCardConfigWrite: { max: 60, windowSeconds: 60 * 60 }, // 60 simpan desain ID Card / jam / admin
  marketplaceUpload: { max: 30, windowSeconds: 60 * 60 }, // 30 unggahan berkas produk / jam / akun
  loginIdentifier: { max: 8, windowSeconds: 15 * 60 }, // 8 percobaan login / 15 menit / identitas
  loginIp: { max: 40, windowSeconds: 15 * 60 }, // 40 percobaan login / 15 menit / IP
} as const;

export type RateLimitName = keyof typeof RATE_LIMITS;

/** IP klien dari header proxy (prioritaskan header edge Vercel agar tidak mudah dipalsukan klien). */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    h.get('x-real-ip')?.trim() ||
    h.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

/**
 * true = aksi diizinkan. Memanggil RPC hit_rate_limit (migration 000021).
 * Fail-open: bila fungsi belum tersedia atau error, aksi tetap diizinkan dan peringatan dicatat,
 * agar gangguan rate limiter tidak memblokir pendaftaran/pengumpulan yang sah.
 */
export async function allowRequest(
  name: RateLimitName,
  subject: string,
  options: { failClosed?: boolean } = {}
): Promise<boolean> {
  const { max, windowSeconds } = RATE_LIMITS[name];
  const { data, error } = await createAdminClient().rpc('hit_rate_limit', {
    p_key: `${name}:${subject}`.slice(0, 200),
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.warn(`[RateLimit] ${name} tidak aktif:`, error.message);
    return options.failClosed ? false : true;
  }
  return data !== false;
}

export function rateLimitedError(message = 'Terlalu banyak permintaan. Silakan coba lagi beberapa saat lagi.'): ActionError {
  return { success: false, title: 'Terlalu Banyak Permintaan', error: message, code: 'RATE_LIMITED' };
}
