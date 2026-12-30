import type { UserRole } from '@/constants/auth';

/**
 * Katalog permission jabatan. Harus sama dengan tabel public.permissions
 * (supabase/migration/012_position_permissions.sql, 014, 021, 022, 037, 044). Jabatan bersifat
 * dinamis, permission tidak: tiap kode di sini dicek oleh kode aplikasi dan/atau RLS.
 */
export const PERMISSIONS = [
  'laporan.lihat_semua',
  'periode.kelola',
  'pengumuman.kelola',
  'keuangan.verifikasi',
  'tahfidz.koordinator',
  'jabatan.kelola',
  'perizinan.setujui',
  'presensi.kelola',
  'spmb.kelola',
  'tahsin.pengajar',
  'tabungan.lihat',
  'sop.kelola',
  'rapat.kelola',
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
  'presensi.kelola': 'Kelola Presensi Guru',
  'spmb.kelola': 'Kelola SPMB',
  'tahsin.pengajar': 'Pengajar Tahsin',
  'tabungan.lihat': 'Lihat Tabungan Siswa',
  'sop.kelola': 'Kelola SOP Sekolah',
  'rapat.kelola': 'Kelola Manajemen Rapat',
};

/** Ringkasan halaman/fitur yang terbuka bagi role guru ketika hak akses ini dicentang. */
export const PERMISSION_ROUTE_HINTS: Record<Permission, string> = {
  'laporan.lihat_semua': 'Panel Pimpinan (/dashboard/guru) · Rekap Presensi Guru (/dashboard/guru/rekap-presensi)',
  'periode.kelola': 'Tahun Ajaran & Periode (/dashboard/admin/tahun-ajaran · aktivasi khusus Admin/Super Admin)',
  'pengumuman.kelola': 'Pengumuman (/dashboard/pengumuman)',
  'keuangan.verifikasi': 'Keuangan Sekolah (/dashboard/guru/keuangan)',
  'tahfidz.koordinator': 'Tahsin & Tahfidz (/dashboard/guru/tahfidz)',
  'jabatan.kelola': 'Data Tenaga Pendidik (/dashboard/admin/guru) · Jabatan (/dashboard/admin/jabatan)',
  'perizinan.setujui': 'Perizinan Guru (/dashboard/guru/perizinan)',
  'presensi.kelola': 'Koreksi Absen Guru (/dashboard/guru/presensi)',
  'spmb.kelola': 'Verifikasi SPMB (/dashboard/admin/spmb)',
  'tahsin.pengajar': 'Tahsin & Tahfidz (/dashboard/guru/tahfidz)',
  'tabungan.lihat': 'Tabungan Siswa (/dashboard/tabungan)',
  'sop.kelola': 'SOP Sekolah (/dashboard/sop-sekolah)',
  'rapat.kelola': 'Manajemen Rapat (/dashboard/rapat/jadwal, /notulen, /presensi, /follow-up)',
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
