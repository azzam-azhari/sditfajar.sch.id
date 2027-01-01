import type { Permission } from '@/constants/permissions';

export interface TechStackItem {
  name: string;
  category: string;
  detail: string;
}

export interface RoleDocItem {
  role: 'super_admin' | 'admin' | 'guru' | 'murid' | 'wali_murid';
  label: string;
  identifier: string;
  initialPassword: string;
  homePath: string;
  scope: string;
}

export interface PermissionDocItem {
  code: Permission;
  label: string;
  defaultHolders: string;
  routes: string;
  notes: string;
}

export interface FeatureLinkItem {
  title: string;
  href: string;
  description: string;
  roles: string[];
  superAdminOnly?: boolean;
}

export interface FeatureGroup {
  id: string;
  title: string;
  items: FeatureLinkItem[];
}

export type PeriodResetCategoryId = 'semester' | 'academic_year' | 'monthly' | 'cumulative';

export interface PeriodResetItem {
  module: string;
  behavior: string;
  archiveNote: string;
}

export interface PeriodResetCategory {
  id: PeriodResetCategoryId;
  title: string;
  badge: string;
  tone: 'info' | 'warning' | 'neutral' | 'success';
  summary: string;
  items: PeriodResetItem[];
}

export interface SopItem {
  id: string;
  title: string;
  audience: string;
  steps: string[];
  tip?: string;
}

export interface DbGroupItem {
  domain: string;
  tables: string[];
  notes: string;
}

export interface SecurityLayerItem {
  layer: string;
  detail: string;
}

export interface StorageBucketItem {
  name: string;
  visibility: 'Publik' | 'Privat (Signed URL)';
  usage: string;
}

export interface DevCommandItem {
  command: string;
  purpose: string;
}

export const PROJECT_OVERVIEW = {
  name: 'Portal Website & Manajemen Sekolah SDIT Fajar',
  summary:
    'Aplikasi web terpadu yang menggabungkan website profil & pendaftaran online (SPMB) publik dengan 5 portal dashboard internal (Super Admin, Admin, Guru, Murid, Wali Murid) serta dukungan PWA.',
  flowSteps: [
    'Super Admin menetapkan identitas sekolah, NPSN, pengaturan pembayaran, hak akses jabatan, dan akun staf.',
    'Admin mengelola Tahun Ajaran & Semester, Rombel & Wali Kelas, Mapel, Penugasan Mengajar, Jadwal, SPMB, Data Murid/Wali, dan Tagihan.',
    'Guru mengajar sesuai penugasan aktif: mengelola Materi, Tugas, Buku Nilai, Presensi Guru & Murid, Perizinan, Tahsin/Tahfidz/Tilawah, serta Tabungan (Wali Kelas).',
    'Murid & Wali Murid mengakses jadwal, materi, tugas, nilai, presensi, hafalan Qur’an, tabungan, tagihan/kuitansi, pengumuman, dan marketplace sesuai hak akses masing-masing.',
  ],
} as const;

export const TECH_STACK: TechStackItem[] = [
  { name: 'Next.js 16 (App Router + Turbopack)', category: 'Framework', detail: 'Server Components, Server Actions, Cache Components, dan proxy middleware CSP.' },
  { name: 'React 19 & TypeScript 5', category: 'Frontend', detail: 'Strict type checking (tsc --noEmit) dan React Server/Client boundary.' },
  { name: 'Tailwind CSS 4 & shadcn/ui', category: 'UI', detail: 'Desain responsif mobile-first dengan komponen Radix UI, Lucide Icons, dan tema terang/gelap.' },
  { name: 'Supabase (Auth, Postgres, RLS, Storage)', category: 'Backend & DB', detail: 'Row Level Security 100% aktif, fungsi RPC/trigger SQL, dan 7 bucket penyimpanan.' },
  { name: 'Zod 4 & React Hook Form', category: 'Validasi', detail: 'Validasi input terpusat di klien dan Server Actions.' },
  { name: 'ExcelJS & nuqs', category: 'Utilitas', detail: 'Template impor/ekspor Excel resmi, ekspor CSV tagihan, dan filter URL sinkron server.' },
  { name: 'Vitest & Playwright', category: 'Pengujian', detail: 'Unit test skema/helper, integration test RLS/IDOR, serta E2E test akses role.' },
];

export const ROLE_DOCS: RoleDocItem[] = [
  {
    role: 'super_admin',
    label: 'Super Admin',
    identifier: 'Email atau Username',
    initialPassword: 'Ditetapkan sistem / Supabase Auth',
    homePath: '/dashboard/super-admin',
    scope: 'Akses penuh tingkat sekolah: seluruh menu Admin + Manajemen Pengguna, Identitas Sekolah/NPSN, Pengaturan Pembayaran, Hak Akses Jabatan, dan Audit Log.',
  },
  {
    role: 'admin',
    label: 'Admin Akademik',
    identifier: 'Email atau Username',
    initialPassword: 'Dibuat Super Admin (wajib ganti saat login pertama)',
    homePath: '/dashboard/admin',
    scope: 'Operasional akademik & kesiswaan: Tahun Ajaran/Semester (termasuk aktivasi & kenaikan kelas), Rombel, Guru, Jabatan, SPMB, Murid, Wali Murid, Mapel, Penugasan, Jadwal, Tagihan, Berita, Pengumuman, Marketplace.',
  },
  {
    role: 'guru',
    label: 'Guru / Tenaga Pendidik',
    identifier: 'Email Sekolah atau Username',
    initialPassword: 'Dibuat Admin / impor Excel (wajib ganti saat login pertama)',
    homePath: '/dashboard/guru',
    scope: 'Portal mengajar & presensi pribadi (Materi, Tugas, Nilai, Jadwal, Presensi Guru/Murid, Perizinan, Tahsin/Tahfidz/Tilawah, Berita, Game Edukasi) ditambah menu tambahan sesuai jabatan aktif.',
  },
  {
    role: 'murid',
    label: 'Murid',
    identifier: 'NIS (Nomor Induk Siswa)',
    initialPassword: 'Format bawaan tempatddmmyyyy (wajib ganti saat login pertama)',
    homePath: '/dashboard/murid',
    scope: 'Jadwal, Materi, Tugas, Nilai, Hafalan Qur’an, Prestasi, Pelanggaran pribadi, dan Pengumuman.',
  },
  {
    role: 'wali_murid',
    label: 'Wali Murid',
    identifier: 'Nomor WhatsApp / HP (atau Email)',
    initialPassword: 'Nomor WhatsApp terdaftar / dibuat Admin (wajib ganti saat login pertama)',
    homePath: '/dashboard/wali-murid',
    scope: 'Memantau Data Anak (multi-anak), Jadwal, Tugas, Nilai, Presensi, Hafalan, Tabungan, Tagihan & Kuitansi, Marketplace, Prestasi, Pelanggaran anak, dan Pengumuman.',
  },
];

export const SUPER_ADMIN_BOUNDARY_NOTE =
  'Super Admin sengaja tidak membuka portal personal Guru, Murid, dan Wali Murid agar jejak audit pembelajaran, absensi pribadi, dan transaksi wali murid tetap bersih (pemisahan tugas).';

export const PERMISSION_DOCS: PermissionDocItem[] = [
  {
    code: 'laporan.lihat_semua',
    label: 'Lihat Semua Laporan',
    defaultHolders: 'Kepala Sekolah, Wakil Kepala',
    routes: '/dashboard/guru (Panel Pimpinan), /dashboard/guru/rekap-presensi',
    notes: 'Melihat rekap presensi seluruh guru, ekspor Excel presensi, serta laporan akademik & presensi murid lintas kelas.',
  },
  {
    code: 'periode.kelola',
    label: 'Atur & Approve Periode',
    defaultHolders: 'Kepala Sekolah',
    routes: '/dashboard/admin/tahun-ajaran',
    notes: 'Guru pemegang izin ini hanya dapat melihat & menyiapkan draf. Perubahan status aktif & transisi kenaikan kelas tetap khusus Admin & Super Admin.',
  },
  {
    code: 'pengumuman.kelola',
    label: 'Kelola Pengumuman',
    defaultHolders: 'Kepala Sekolah',
    routes: '/dashboard/pengumuman',
    notes: 'Membuat, menerbitkan, dan mengelola pengumuman terarah sekolah.',
  },
  {
    code: 'keuangan.verifikasi',
    label: 'Verifikasi Keuangan',
    defaultHolders: 'Bendahara Sekolah',
    routes: '/dashboard/guru/keuangan',
    notes: 'Menyetujui/menolak bukti transfer wali murid, mencatat pembayaran tunai, dan mengekspor rekap CSV tagihan.',
  },
  {
    code: 'tahfidz.koordinator',
    label: 'Koordinator Tahfidz',
    defaultHolders: 'Koordinator Tahfidz',
    routes: '/dashboard/guru/tahfidz',
    notes: 'Melihat rekap seluruh murid aktif dan mencatat setoran tahfidz/tahsin/tilawah lintas rombel.',
  },
  {
    code: 'jabatan.kelola',
    label: 'Kelola Jabatan',
    defaultHolders: 'Kepala Sekolah, Operator Sekolah',
    routes: '/dashboard/admin/guru, /dashboard/admin/jabatan',
    notes: 'Mengelola data jabatan guru dengan proteksi anti self-escalation (tidak bisa menaikkan hak akses sendiri). Hak akses per jabatan diatur Super Admin.',
  },
  {
    code: 'perizinan.setujui',
    label: 'Setujui Perizinan Guru',
    defaultHolders: 'Kepala Sekolah',
    routes: '/dashboard/guru/perizinan',
    notes: 'Menyetujui atau menolak pengajuan izin, cuti, dan sakit seluruh guru beserta bukti & guru pengganti.',
  },
  {
    code: 'presensi.kelola',
    label: 'Kelola Presensi Guru',
    defaultHolders: 'Kepala Sekolah',
    routes: '/dashboard/guru/presensi',
    notes: 'Menyetujui/menolak koreksi absen guru (anti self-approval).',
  },
  {
    code: 'spmb.kelola',
    label: 'Kelola SPMB',
    defaultHolders: 'Panitia SPMB',
    routes: '/dashboard/admin/spmb',
    notes: 'Meninjau pendaftar SPMB, memeriksa berkas persyaratan, dan mempromosikan calon murid menjadi murid aktif.',
  },
  {
    code: 'tahsin.pengajar',
    label: 'Pengajar Tahsin',
    defaultHolders: 'Pengajar Tahsin',
    routes: '/dashboard/guru/tahfidz',
    notes: 'Memilih murid binaan tahsin lintas rombel (1 murid = 1 pengajar tahsin aktif) dan mencatat setoran.',
  },
  {
    code: 'tabungan.lihat',
    label: 'Lihat Tabungan Siswa',
    defaultHolders: 'Kepala Sekolah, Wakil Kepala',
    routes: '/dashboard/tabungan',
    notes: 'Hanya lihat tabungan seluruh rombel tahun ajaran aktif. Input setoran/penarikan tetap khusus Wali Kelas rombelnya.',
  },
  {
    code: 'sop.kelola',
    label: 'Kelola SOP Sekolah',
    defaultHolders: 'Kepala Sekolah',
    routes: '/dashboard/sop-sekolah',
    notes: 'Membuat, mengubah, mengarsipkan, dan menghapus SOP sekolah serta lampiran PDF resmi. Pemegang laporan.lihat_semua hanya membaca SOP berstatus Berlaku.',
  },
  {
    code: 'rapat.kelola',
    label: 'Kelola Manajemen Rapat',
    defaultHolders: 'Kepala Sekolah, Wakil Kepala Sekolah',
    routes: '/dashboard/rapat/jadwal, /notulen, /presensi, /follow-up',
    notes: 'Mengelola jadwal rapat, notulen, daftar hadir, dan follow up rapat sekolah (termasuk rapat Khusus Pimpinan). Guru biasa hanya membaca rapat Semua Guru; notulis & penanggung jawab dapat memperbarui data tugas miliknya.',
  },
  {
    code: 'buku_tamu.kelola',
    label: 'Kelola Buku Tamu',
    defaultHolders: 'Tenaga Usaha (TU)',
    routes: '/dashboard/buku-tamu',
    notes: 'Mencatat, mengubah, menandai selesai kunjungan, mencetak laporan, dan menghapus entri buku tamu sekolah. Pemegang laporan.lihat_semua hanya melihat dan mencetak.',
  },
];

export const PERIOD_RESET_CORE_PRINCIPLE =
  'Tidak ada data yang dihapus saat Tahun Ajaran atau Semester berganti. Sistem hanya memindahkan penanda aktif dan memfilter tampilan ke periode berjalan, sementara seluruh riwayat lama tetap aman di database.';

export const PERIOD_RESET_SUMMARY: PeriodResetCategory[] = [
  {
    id: 'semester',
    title: 'Otomatis Mulai Baru Saat Ganti Semester (Ganjil ↔ Genap)',
    badge: 'Per Semester',
    tone: 'info',
    summary: 'Tampilan operasional belajar-mengajar langsung bersih untuk semester aktif baru; data semester sebelumnya tetap bisa dilihat sebagai arsip.',
    items: [
      {
        module: 'Penugasan Mengajar',
        behavior: 'Otomatis kosong di semester baru sampai Admin menetapkan atau menyalin dari semester sebelumnya.',
        archiveNote: 'Gunakan tombol "Salin dari Semester Lain" di Penugasan atau Transisi Periode.',
      },
      {
        module: 'Materi & Tugas (Guru, Murid, Wali)',
        behavior: 'Dashboard & daftar utama hanya menampilkan materi/tugas semester aktif.',
        archiveNote: 'Guru dapat membuka materi/tugas lama lewat tombol "Lihat Arsip Semester Lalu".',
      },
      {
        module: 'Buku Nilai & Statistik Dashboard',
        behavior: 'Input nilai akhir, daftar tugas menunggu dinilai, dan ringkasan panel Kepala Sekolah/Wali Kelas mengikuti semester aktif.',
        archiveNote: 'Riwayat Nilai Akhir Semester murid & wali tetap tampil lengkap dengan label semester & tahun ajaran.',
      },
    ],
  },
  {
    id: 'academic_year',
    title: 'Otomatis Mulai Baru Saat Ganti Tahun Ajaran',
    badge: 'Per Tahun Ajaran',
    tone: 'warning',
    summary: 'Struktur kelas, tabungan, poin pelanggaran, dan pengaturan periode terpisah per Tahun Ajaran.',
    items: [
      {
        module: 'Rombel, Wali Kelas & Keanggotaan Murid',
        behavior: 'Hanya rombel & wali kelas tahun ajaran aktif yang tampil. Murid tidak dipindah otomatis—harus diproses lewat fitur Kenaikan Kelas / Kelulusan.',
        archiveNote: 'Riwayat rombel lama tercatat di class_students (status moved/graduated).',
      },
      {
        module: 'Jadwal Pelajaran & Presensi Murid (Guru)',
        behavior: 'Jadwal mengajar & sesi Presensi Murid hanya memuat rombel tahun ajaran aktif.',
        archiveNote: 'Presensi murid lama tetap tersimpan dan bisa dilihat lewat filter bulan.',
      },
      {
        module: 'Tabungan Siswa',
        behavior: 'Saldo dihitung per murid per Tahun Ajaran, sehingga di rombel tahun baru saldo mulai dari Rp 0.',
        archiveNote: 'Riwayat transaksi tahun lama tetap tersimpan di database.',
      },
      {
        module: 'Rekap Poin Pelanggaran',
        behavior: 'Total poin pelanggaran otomatis dihitung ulang sesuai rentang tanggal Tahun Ajaran aktif.',
        archiveNote: 'Tabel riwayat pelanggaran tetap menyimpan catatan semua periode.',
      },
      {
        module: 'Tagihan & Rekap Keuangan (SPP/Iuran)',
        behavior: 'Default filter halaman Tagihan/Keuangan mengikuti Tahun Ajaran aktif.',
        archiveNote: 'Pilih "Semua Tahun Ajaran" pada filter untuk memantau tunggakan tahun sebelumnya.',
      },
      {
        module: 'Jabatan Guru Terikat Tahun Ajaran',
        behavior: 'Jabatan yang memiliki academic_year_id (seperti Wali Kelas) otomatis berhenti berlaku saat tahun ajarannya tidak lagi aktif.',
        archiveNote: 'Jabatan struktural tanpa tahun ajaran (Kepala Sekolah, Bendahara, dll.) tetap aktif lintas tahun.',
      },
    ],
  },
  {
    id: 'monthly',
    title: 'Reset Tiap Ganti Bulan Kalender (Bukan Per Semester / Tahun Ajaran)',
    badge: 'Per Bulan (YYYY-MM)',
    tone: 'neutral',
    summary: 'Modul kehadiran guru dan kalender presensi tidak direset oleh pergantian semester atau tahun ajaran.',
    items: [
      {
        module: 'Presensi Guru, Perizinan & Koreksi Absen',
        behavior: 'Statistik hadir, terlambat, izin/sakit/cuti, alpa, dan rekap Excel dihitung per bulan kalender.',
        archiveNote: 'Ganti bulan pada pemilih bulan untuk meninjau riwayat bulan-bulan sebelumnya.',
      },
      {
        module: 'Ringkasan Presensi Murid (Murid/Wali/Guru)',
        behavior: 'Persentase kehadiran dihitung per bulan kalender berjalan (tetap lanjut saat Ganjil → Genap).',
        archiveNote: 'Riwayat harian dapat dibuka kembali dengan memilih bulan terkait.',
      },
    ],
  },
  {
    id: 'cumulative',
    title: 'Tidak Pernah Direset (Tetap Lanjut / Kumulatif)',
    badge: 'Kumulatif',
    tone: 'success',
    summary: 'Data pokok sekolah dan catatan progres jangka panjang tetap berlanjut antar periode.',
    items: [
      {
        module: 'Data Pokok & Master',
        behavior: 'Akun pengguna, biodata Guru, Murid, Wali Murid, Master Tingkat Kelas (1–6), Master Mapel, dan Master Jabatan.',
        archiveNote: 'Murid lulus ditandai status "lulus" dan dinonaktifkan lewat fitur Kelulusan.',
      },
      {
        module: 'Tahfidz, Tahsin & Tilawah (Al-Qur’an)',
        behavior: 'Progres hafalan, jilid tahsin, bacaan tilawah, dan murid binaan tahsin bersifat kumulatif sepanjang masa sekolah.',
        archiveNote: 'Daftar murid yang tampil di halaman guru tetap disaring ke rombel tahun ajaran aktif.',
      },
      {
        module: 'Prestasi, Berita, Pengumuman, Marketplace & Audit Log',
        behavior: 'Seluruh publikasi, prestasi, produk/pesanan marketplace, dan log audit tersimpan permanen.',
        archiveNote: 'Semua perubahan sensitif tercatat di Audit Log Super Admin.',
      },
    ],
  },
];

export const PUBLIC_ROUTES: FeatureLinkItem[] = [
  { title: 'Beranda Sekolah', href: '/', description: 'Landing page utama profil singkat, program unggulan, dan informasi sekolah.', roles: ['Publik'] },
  { title: 'Profil, Sejarah & Manajemen', href: '/profil', description: 'Visi misi, sejarah (/profil/sejarah), dan struktur manajemen (/profil/manajemen).', roles: ['Publik'] },
  { title: 'Kurikulum & Ekstrakurikuler', href: '/kurikulum', description: 'Informasi kurikulum Islam Terpadu (/kurikulum) dan ekstrakurikuler (/ekstrakurikuler).', roles: ['Publik'] },
  { title: 'Berita Sekolah', href: '/berita', description: 'Publikasi artikel sekolah berbasis Markdown lengkap dengan gambar OG otomatis.', roles: ['Publik'] },
  { title: 'SPMB Online & Cek Status', href: '/spmb', description: 'Formulir pendaftaran murid baru (/spmb) dan pelacakan status pendaftaran (/spmb/status).', roles: ['Publik'] },
  { title: 'Marketplace Publik', href: '/marketplace', description: 'Etalase buku, modul, dan perlengkapan sekolah (pembelian lewat portal Wali Murid).', roles: ['Publik'] },
  { title: 'Kontak & Instalasi PWA', href: '/kontak', description: 'Informasi kontak & peta lokasi (/kontak) serta panduan pasang aplikasi (/aplikasi).', roles: ['Publik'] },
];

export const DASHBOARD_MODULES: FeatureGroup[] = [
  {
    id: 'master',
    title: 'Data Master',
    items: [
      { title: 'Tahun Ajaran & Periode', href: '/dashboard/admin/tahun-ajaran', description: 'Kelola kalender akademik, aktivasi tahun ajaran/semester (khusus Admin/Super Admin), serta tab Transisi & Kenaikan Kelas.', roles: ['Admin', 'Super Admin'] },
      { title: 'Rombel & Kelas', href: '/dashboard/admin/rombel', description: 'Kelola rombongan belajar per tahun ajaran dan penetapan wali kelas (aturan 1 guru = maks. 1 rombel/tahun).', roles: ['Admin', 'Super Admin'] },
      { title: 'Data Tenaga Pendidik', href: '/dashboard/admin/guru', description: 'Biodata lengkap guru, NUPTK, status kepegawaian, jabatan, serta impor massal Excel.', roles: ['Admin', 'Super Admin', 'Guru (jabatan.kelola)'] },
      { title: 'Jabatan', href: '/dashboard/admin/jabatan', description: 'Master jabatan fungsional guru dan pengaturan 11 hak akses jabatan (hak akses diatur Super Admin).', roles: ['Admin', 'Super Admin', 'Guru (jabatan.kelola)'] },
    ],
  },
  {
    id: 'kesiswaan',
    title: 'Kesiswaan',
    items: [
      { title: 'Verifikasi SPMB', href: '/dashboard/admin/spmb', description: 'Tinjau pendaftar & berkas privat, ubah status seleksi, dan promosikan pendaftar diterima ke data murid aktif.', roles: ['Admin', 'Super Admin', 'Guru (spmb.kelola)'] },
      { title: 'Data Pokok Murid', href: '/dashboard/admin/siswa', description: 'Biodata, data kependudukan/kesehatan (RLS ketat), rombel, status 6 opsi, reset password, dan impor Excel.', roles: ['Admin', 'Super Admin'] },
      { title: 'Data Wali Murid', href: '/dashboard/admin/wali-murid', description: 'Biodata wali, penautan multi-anak, impor Excel, dan cetak kredensial awal.', roles: ['Admin', 'Super Admin'] },
      { title: 'Siswa Berprestasi', href: '/dashboard/prestasi', description: 'Catat prestasi murid tingkat sekolah hingga internasional beserta foto (dibaca semua warga sekolah).', roles: ['Semua Role'] },
      { title: 'Pelanggaran Siswa', href: '/dashboard/pelanggaran', description: 'Catat pelanggaran & poin (ringan/sedang/berat) dengan rekap poin otomatis per Tahun Ajaran aktif.', roles: ['Semua Role (terbatas RLS)'] },
    ],
  },
  {
    id: 'pembelajaran',
    title: 'Pembelajaran, LMS & Game Edukatif',
    items: [
      { title: 'Mata Pelajaran', href: '/dashboard/admin/mapel', description: 'Master kurikulum mata pelajaran per tingkat kelas 1–6.', roles: ['Admin', 'Super Admin'] },
      { title: 'Penugasan Mengajar', href: '/dashboard/admin/penugasan', description: 'Tetapkan guru pengampu per mapel, rombel, dan semester aktif + tombol Salin dari Semester Lain.', roles: ['Admin', 'Super Admin'] },
      { title: 'Jadwal Pelajaran', href: '/dashboard/jadwal', description: 'Jadwal mingguan Senin–Jumat per rombel dengan trigger anti-bentrok guru dan kelas.', roles: ['Semua Role'] },
      { title: 'Game Edukatif', href: '/dashboard/game-matematika', description: 'Game Matematika Kelas 1 (/dashboard/game-matematika), Jam & Kantin Kejujuran Kelas 2 (/dashboard/game-jam-kantin), Kebun & Dapur Berbagi Kelas 3 (/dashboard/game-perkalian-pecahan), Arsitek & Taman Sekolah Kelas 4 (/dashboard/game-bangun-sudut), Dapur & Koperasi Cermat Kelas 5 (/dashboard/game-pecahan-kpk), dan Studio 3D & Data Sekolah Kelas 6 (/dashboard/game-ruang-data) untuk media ajar.', roles: ['Admin', 'Super Admin', 'Guru'] },
    ],
  },
  {
    id: 'keuangan',
    title: 'Keuangan & Marketplace',
    items: [
      { title: 'Tagihan & Pembayaran', href: '/dashboard/admin/tagihan', description: 'Buat tagihan massal/individu, filter per Tahun Ajaran, verifikasi bukti transfer, catat tunai, kuitansi, dan ekspor CSV.', roles: ['Admin', 'Super Admin', 'Guru (keuangan.verifikasi)'] },
      { title: 'Tabungan Siswa', href: '/dashboard/tabungan', description: 'Rekap & riwayat tabungan per rombel tahun ajaran aktif (input oleh Wali Kelas, Admin/Kepsek hanya lihat).', roles: ['Admin', 'Super Admin', 'Wali Kelas', 'Guru (tabungan.lihat)'] },
      { title: 'Koperasi Sekolah & Marketplace', href: '/dashboard/koperasi/stok', description: 'Kelola stok & katalog produk koperasi/marketplace, kasir penjualan, dan laporan keuangan koperasi.', roles: ['Admin', 'Super Admin', 'Guru (keuangan.verifikasi)', 'Kepala Sekolah (laporan)'] },
      { title: 'Pengaturan Pembayaran', href: '/dashboard/super-admin/pembayaran', description: 'Aktifkan jenis tagihan, rekening transfer manual SPP/iuran, dan rekening formulir SPMB.', roles: ['Super Admin'], superAdminOnly: true },
    ],
  },
  {
    id: 'informasi-sistem',
    title: 'Informasi & Kontrol Sistem',
    items: [
      { title: 'Berita Sekolah', href: '/dashboard/berita', description: 'Editor berita Markdown, kompresi cover WebP otomatis, dan publikasi ke halaman publik.', roles: ['Admin', 'Super Admin', 'Guru'] },
      { title: 'Buku Tamu', href: '/dashboard/buku-tamu', description: 'Pencatatan kunjungan tamu sekolah, pelacakan status berkunjung/selesai, dan cetak laporan PDF.', roles: ['Admin', 'Super Admin', 'Guru (buku_tamu.kelola)', 'Kepala Sekolah (baca)'] },
      { title: 'Pengumuman', href: '/dashboard/pengumuman', description: 'Pengumuman terarah ke seluruh sekolah, role tertentu, satu kelas, atau satu murid.', roles: ['Semua Role'] },
      { title: 'Manajemen Pengguna', href: '/dashboard/super-admin/users', description: 'Kelola seluruh akun pengguna lintas role, status aktif, dan reset kata sandi.', roles: ['Super Admin'], superAdminOnly: true },
      { title: 'Identitas Sekolah', href: '/dashboard/super-admin/settings', description: 'Pengaturan nama sekolah, logo, NPSN, kontak, WhatsApp, alamat, dan tautan media sosial.', roles: ['Super Admin'], superAdminOnly: true },
      { title: 'Audit Log', href: '/dashboard/super-admin/audit-logs', description: 'Jejak rekam permanen seluruh aksi sensitif (aktivasi periode, kenaikan kelas, mutasi akun, verifikasi pembayaran).', roles: ['Super Admin'], superAdminOnly: true },
    ],
  },
];

export const OPERATIONAL_SOPS: SopItem[] = [
  {
    id: 'sop-tahun-ajaran',
    title: 'SOP Pergantian Tahun Ajaran Baru (Rollover)',
    audience: 'Admin & Super Admin',
    steps: [
      'Buka Tahun Ajaran & Periode → Tambah Tahun Ajaran baru (centang "Otomatis buat Semester Ganjil & Genap", biarkan belum aktif dulu agar operasional lama tidak terganggu).',
      'Buka tab Transisi & Kenaikan Kelas → jalankan Salin Struktur Rombel dari tahun lama ke tahun baru.',
      'Proses Kelulusan untuk rombel Kelas 6 terlebih dahulu (mode "Luluskan Murid"), lalu proses Kenaikan Kelas berurutan dari Kelas 5 → 6, 4 → 5, sampai 1 → 2 (hapus centang murid yang tinggal kelas).',
      'Aktifkan Tahun Ajaran baru (dropdown header atau tombol Aktifkan). Sistem otomatis mengaktifkan Semester Ganjil dan membuat pengaturan periode sekolah.',
      'Tetapkan Wali Kelas pada rombel baru, atur Penugasan Mengajar, dan susun Jadwal Pelajaran.',
    ],
    tip: 'Promosikan calon murid baru hasil SPMB ke rombel Kelas 1 setelah Tahun Ajaran baru aktif agar langsung masuk ke rombel tahun berjalan.',
  },
  {
    id: 'sop-semester',
    title: 'SOP Pergantian Semester (Ganjil → Genap)',
    audience: 'Admin & Super Admin',
    steps: [
      'Pastikan seluruh guru selesai menginput Nilai Akhir Semester Ganjil di Buku Nilai.',
      'Buka Tahun Ajaran & Periode → klik Aktifkan pada Semester Genap di Tahun Ajaran aktif.',
      'Buka Penugasan Mengajar → klik "Salin dari Semester Lain" (atau lewat tab Transisi) untuk menyalin penugasan dari Semester Ganjil ke Semester Genap.',
      'Periksa apakah ada perubahan guru pengampu mapel atau jadwal, lalu sesuaikan seperlunya.',
    ],
    tip: 'Rombel, keanggotaan murid, jadwal pelajaran, tabungan, dan presensi bulanan tidak perlu dibuat ulang saat pindah Ganjil → Genap.',
  },
  {
    id: 'sop-spmb-impor',
    title: 'SOP SPMB & Impor Massal Excel',
    audience: 'Admin, Super Admin & Panitia SPMB',
    steps: [
      'Untuk pendaftar baru online: pantau daftar di Verifikasi SPMB → periksa berkas persyaratan → ubah status ke Diterima → klik Promosikan ke Siswa Aktif (akun murid & wali murid dibuat otomatis).',
      'Untuk data massal (Guru, Murid, atau Wali Murid): unduh template Excel resmi dari tombol Impor pada halaman terkait.',
      'Pastikan nama rombel pada kolom kelas siswa persis sama dengan nama rombel di Tahun Ajaran aktif, lalu unggah untuk validasi & simpan atomik.',
      'Unduh file kredensial awal dan bagikan secara aman; pengguna wajib mengganti password saat login pertama.',
    ],
  },
  {
    id: 'sop-keuangan',
    title: 'SOP Tagihan, Verifikasi Transfer & Tabungan',
    audience: 'Super Admin, Admin, Bendahara & Wali Kelas',
    steps: [
      'Super Admin mengaktifkan jenis pembayaran & rekening bank tujuan di Pengaturan Pembayaran.',
      'Admin membuat tagihan massal per rombel atau per murid di Tagihan & Pembayaran (duplikat periode yang sama otomatis dilewati).',
      'Wali murid mengunggah bukti transfer di portalnya; Admin/Bendahara memverifikasi di tab Verifikasi Bukti (atau mencatat bayar tunai). Kuitansi resmi terbit otomatis saat lunas.',
      'Tabungan siswa dicatat harian oleh Wali Kelas masing-masing (maksimal 1x setoran/hari/murid, penarikan divalidasi terhadap saldo tahun ajaran aktif).',
    ],
  },
];

export const DATABASE_GROUPS: DbGroupItem[] = [
  {
    domain: 'Pengguna & Struktur Sekolah',
    tables: ['profiles', 'school_settings', 'academic_years', 'semesters', 'school_period_settings', 'classes', 'classrooms', 'class_students'],
    notes: '1 tahun ajaran aktif & 1 semester aktif per tahun dijaga partial unique index; aktivasi dijaga trigger & RPC khusus Admin/Super Admin.',
  },
  {
    domain: 'Pendidik, Murid, Wali & Jabatan',
    tables: ['teachers', 'teacher_personal_data', 'students', 'student_personal_data', 'parents', 'parent_personal_data', 'parent_students', 'positions', 'permissions', 'position_permissions', 'teacher_positions'],
    notes: 'Data pribadi/kependudukan dipisah ke tabel 1:1 ber-RLS ketat. Jabatan ber-academic_year_id otomatis mengikuti tahun ajaran aktif.',
  },
  {
    domain: 'Pembelajaran, LMS & Al-Qur’an',
    tables: ['subjects', 'teaching_assignments', 'schedules', 'materials', 'assignments', 'assignment_submissions', 'grades', 'tahfidz_records', 'tahsin_students', 'tahsin_records', 'tilawah_records'],
    notes: 'Trigger menjaga jadwal bebas bentrok, integritas pengumpulan tugas (deadline & toleransi), dan 1 pengajar tahsin aktif per murid.',
  },
  {
    domain: 'Kehadiran & Kesiswaan',
    tables: ['teacher_attendances', 'teacher_leave_requests', 'teacher_attendance_corrections', 'student_attendances', 'student_achievements', 'student_violations'],
    notes: 'Presensi guru tervalidasi jam WIB (06.30–07.00 tepat waktu) & overlap izin. Koreksi absen disetujui langsung memperbarui teacher_attendances via trigger internal.',
  },
  {
    domain: 'SPMB, Keuangan, Tabungan & Konten',
    tables: ['admission_waves', 'student_registration_applications', 'student_registration_documents', 'payment_settings', 'payment_invoices', 'payment_transactions', 'payment_receipts', 'payment_proofs', 'student_savings', 'marketplace_products', 'marketplace_orders', 'marketplace_order_items', 'news_posts', 'announcements', 'audit_logs', 'import_batches'],
    notes: 'Status paid tagihan hanya dapat diubah lewat RPC pembayaran; saldo tabungan dijaga non-negatif per tahun ajaran dengan advisory lock.',
  },
];

export const SECURITY_LAYERS: SecurityLayerItem[] = [
  { layer: 'Row Level Security (RLS)', detail: 'Aktif di 100% tabel public dengan pemisahan policy SELECT/INSERT/UPDATE/DELETE dan optimasi (select auth.uid()).' },
  { layer: 'Proxy Guard & CSP Nonce', detail: 'src/proxy.ts memverifikasi sesi, status aktif, kewajiban ganti password, batasan role/permission rute, serta memasang header Content-Security-Policy ber-nonce.' },
  { layer: 'Otorisasi Server Actions & DB', detail: 'Setiap mutasi memverifikasi requireRole/requirePermission + skema Zod di server dan diperkuat trigger/RPC di PostgreSQL.' },
  { layer: 'Rate Limiting & Audit Log', detail: 'Tabel login_attempts & rate_limit_hits mencegah brute force/spam; audit_logs hanya dapat ditulis server (service role / security definer).' },
  { layer: 'Pemindaian Rahasia Bundle', detail: 'Skrip npm run check:secrets memastikan service role key dan kredensial server tidak pernah bocor ke bundle klien.' },
];

export const STORAGE_BUCKETS: StorageBucketItem[] = [
  { name: 'images', visibility: 'Publik', usage: 'Logo sekolah, foto profil/avatar, cover berita (WebP terkompresi), dan cover produk marketplace.' },
  { name: 'lms-files', visibility: 'Privat (Signed URL)', usage: 'Lampiran materi, berkas tugas guru, dan pengumpulan tugas murid (maks. 10 MB).' },
  { name: 'registration-files', visibility: 'Privat (Signed URL)', usage: 'Berkas persyaratan pendaftaran SPMB (KK, akta, pas foto, KTP orang tua, ijazah TK).' },
  { name: 'payment-files', visibility: 'Privat (Signed URL)', usage: 'Bukti transfer pembayaran manual tagihan SPP/iuran dari wali murid.' },
  { name: 'marketplace-files', visibility: 'Privat (Signed URL)', usage: 'Berkas produk digital (modul/e-book PDF) yang hanya terbuka setelah pesanan lunas.' },
  { name: 'leave-files', visibility: 'Privat (Signed URL)', usage: 'Surat keterangan dokter atau bukti pendukung pengajuan izin/cuti/sakit guru.' },
  { name: 'achievement-photos', visibility: 'Privat (Signed URL)', usage: 'Foto dokumentasi atau piagam prestasi murid.' },
  { name: 'sop-files', visibility: 'Privat (Signed URL)', usage: 'Lampiran dokumen PDF resmi SOP Sekolah pegangan Kepala Sekolah (maks. 10 MB).' },
  { name: 'teacher-attendance-photos', visibility: 'Privat (Signed URL)', usage: 'Foto selfie absensi masuk/pulang guru (dikompres WebP ≤ 70 KB, dihapus otomatis setelah 2 bulan).' },
];

export const DEV_COMMANDS: DevCommandItem[] = [
  { command: 'npm run dev', purpose: 'Menjalankan server pengembangan lokal Next.js.' },
  { command: 'npm run test', purpose: 'Menjalankan seluruh unit test Vitest (validasi, helper, kalender, dokumentasi).' },
  { command: 'npm run typecheck', purpose: 'Memeriksa seluruh tipe TypeScript (tsc --noEmit).' },
  { command: 'npm run lint', purpose: 'Memeriksa aturan ESLint (gunakan npx eslint src untuk khusus direktori kode).' },
  { command: 'npm run build', purpose: 'Membangun production bundle Next.js untuk verifikasi sebelum deploy.' },
  { command: 'npm run check:secrets', purpose: 'Memindai bundle klien agar tidak ada kunci rahasia yang bocor.' },
  { command: 'npm run test:integration', purpose: 'Menjalankan uji integrasi RLS & IDOR ke database uji.' },
  { command: 'npm run test:e2e', purpose: 'Menjalankan uji End-to-End Playwright lintas 5 role.' },
];

export const DEPLOY_CHECKLIST: string[] = [
  'Jalankan migrasi SQL terbaru di supabase/migration/ secara berurutan (terakhir: 053_academic_period_hardening.sql) dan pastikan notify pgrst, \'reload schema\'; dieksekusi.',
  'Pastikan variabel lingkungan (.env / Vercel Environment Variables) untuk NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, dan kunci service role server (server-only) sudah benar.',
  'Jalankan npm run test, npm run typecheck, npx eslint src, npm run build, dan npm run check:secrets dengan hasil 0 error.',
  'Pastikan "Allow new users to sign up" dimatikan di Supabase Authentication dan akun demo sudah dibersihkan sebelum go-live (supabase/scripts/pre-golive-cleanup.sql).',
];

/** Pencocokan pencarian case-insensitive sederhana untuk halaman dokumentasi. */
export function matchesDocQuery(query: string, ...fields: (string | undefined | null)[]): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return fields.some((f) => Boolean(f && f.toLowerCase().includes(q)));
}
