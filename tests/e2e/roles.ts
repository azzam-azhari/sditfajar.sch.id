import path from 'node:path';
import type { AccountKey } from '../accounts';

export interface E2ERole {
  /** Nama file sesi di tests/e2e/.auth. */
  key: string;
  account: AccountKey;
  /** Dashboard tujuan setelah login (ROLE_DASHBOARD_PATH). */
  home: string;
  /** Halaman yang harus terbuka tanpa error untuk role ini. */
  pages: string[];
}

export const ROLES: E2ERole[] = [
  {
    key: 'super-admin',
    account: 'superAdmin',
    home: '/dashboard/super-admin',
    pages: [
      '/dashboard/super-admin',
      '/dashboard/super-admin/users',
      '/dashboard/super-admin/settings',
      '/dashboard/super-admin/audit-logs',
      '/dashboard/super-admin/pembayaran',
      '/dashboard/super-admin/roles',
      '/dashboard/admin/dokumentasi',
      '/dashboard/tabungan',
      '/dashboard/prestasi',
      '/dashboard/pelanggaran',
      '/dashboard/profil',
      '/dashboard/berita',
      '/dashboard/game-matematika',
      '/dashboard/game-jam-kantin',
    ],
  },
  {
    key: 'admin',
    account: 'admin',
    home: '/dashboard/admin',
    pages: [
      '/dashboard/admin',
      '/dashboard/admin/spmb',
      '/dashboard/admin/tahun-ajaran',
      '/dashboard/admin/rombel',
      '/dashboard/admin/mapel',
      '/dashboard/admin/penugasan',
      '/dashboard/jadwal',
      '/dashboard/berita',
      '/dashboard/pengumuman',
      '/dashboard/marketplace',
      '/dashboard/admin/tagihan',
      '/dashboard/admin/siswa',
      '/dashboard/admin/guru',
      '/dashboard/admin/jabatan',
      '/dashboard/admin/wali-murid',
      '/dashboard/admin/dokumentasi',
      '/dashboard/tabungan',
      '/dashboard/prestasi',
      '/dashboard/pelanggaran',
      '/dashboard/profil',
      '/dashboard/game-matematika',
      '/dashboard/game-jam-kantin',
    ],
  },
  {
    key: 'guru',
    // Wali kelas & koordinator tahfidz, tanpa izin keuangan/SPMB/jabatan.
    account: 'guruSiti',
    home: '/dashboard/guru',
    pages: [
      '/dashboard/guru',
      '/dashboard/guru/materi',
      '/dashboard/guru/tugas',
      '/dashboard/guru/nilai',
      '/dashboard/jadwal',
      '/dashboard/guru/presensi',
      '/dashboard/guru/presensi-siswa',
      '/dashboard/guru/perizinan',
      '/dashboard/guru/tahfidz',
      '/dashboard/tabungan',
      '/dashboard/prestasi',
      '/dashboard/pelanggaran',
      '/dashboard/profil',
      '/dashboard/berita',
      '/dashboard/pengumuman',
      '/dashboard/game-matematika',
      '/dashboard/game-jam-kantin',
    ],
  },
  {
    key: 'murid',
    account: 'muridQa',
    home: '/dashboard/murid',
    pages: [
      '/dashboard/murid',
      '/dashboard/murid/jadwal',
      '/dashboard/murid/materi',
      '/dashboard/murid/tugas',
      '/dashboard/murid/nilai',
      '/dashboard/murid/tahfidz',
      '/dashboard/prestasi',
      '/dashboard/pelanggaran',
      '/dashboard/profil',
      '/dashboard/pengumuman',
    ],
  },
  {
    key: 'wali-murid',
    account: 'waliQa',
    home: '/dashboard/wali-murid',
    pages: [
      '/dashboard/wali-murid',
      '/dashboard/wali-murid/anak',
      '/dashboard/wali-murid/tugas',
      '/dashboard/wali-murid/nilai',
      '/dashboard/wali-murid/absensi',
      '/dashboard/wali-murid/tahfidz',
      '/dashboard/wali-murid/tabungan',
      '/dashboard/wali-murid/tagihan',
      '/dashboard/wali-murid/marketplace',
      '/dashboard/prestasi',
      '/dashboard/pelanggaran',
      '/dashboard/profil',
      '/dashboard/pengumuman',
    ],
  },
];

export function storageStatePath(role: E2ERole): string {
  return path.join(__dirname, '.auth', `${role.key}.json`);
}
