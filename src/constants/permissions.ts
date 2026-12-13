import type { UserRole } from '@/constants/auth';

/**
 * Katalog permission jabatan. Harus sama dengan tabel public.permissions
 * (supabase/migration/012_position_permissions.sql, 014, 021, 022). Jabatan bersifat dinamis,
 * permission tidak: tiap kode di sini dicek oleh kode aplikasi dan/atau RLS.
 */
export const PERMISSIONS = [
  'laporan.lihat_semua',
  'periode.kelola',
  'pengumuman.kelola',
  'keuangan.verifikasi',
  'tahfidz.koordinator',
  'jabatan.kelola',
  'perizinan.setujui',
  'spmb.kelola',
  'tahsin.pengajar',
  'tabungan.lihat',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const PERMISSION_LABELS: Record<Permission, string> = {
  'laporan.lihat_semua': 'Lihat Semua Laporan',
  'periode.kelola': 'Atur & Approve Periode',
  'pengumuman.kelola': 'Kelola Pengumuman',
  'keuangan.verifikasi': 'Verifikasi Keuangan',
  'tahfidz.koordinator': 'Koordinator Tahfidz',
  'jabatan.kelola': 'Kelola Jabatan',
  'perizinan.setujui': 'Setujui Perizinan Guru',
  'spmb.kelola': 'Kelola SPMB',
  'tahsin.pengajar': 'Pengajar Tahsin',
  'tabungan.lihat': 'Lihat Tabungan Siswa',
};

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}

/** Kode jabatan (public.positions.code) yang boleh ditetapkan sebagai wali kelas rombel. */
export const HOMEROOM_POSITION_CODE = 'wali_kelas';

/** Admin & super admin memegang semua permission; role lain dari jabatan (hanya guru). */
export function roleHasAllPermissions(role: UserRole): boolean {
  return role === 'admin' || role === 'super_admin';
}
