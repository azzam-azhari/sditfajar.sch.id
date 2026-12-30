-- ==============================================================================
-- 058 - SOP SEKOLAH (PEGANGAN KEPALA SEKOLAH)
-- Menambahkan permission 'sop.kelola' (default: kepala_sekolah), tabel
-- public.school_sops dengan RLS ketat (Opsi 1: kelola = sop.kelola,
-- baca berlaku = laporan.lihat_semua), bucket privat 'sop-files' (PDF <= 10 MB),
-- serta seed awal 8 SOP inti SDIT Fajar.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- ==============================================================================

-- 1. Tambah permission sop.kelola & berikan ke jabatan kepala_sekolah
insert into public.permissions (code, name, description, sort_order) values
  (
    'sop.kelola',
    'Kelola SOP Sekolah',
    'Membuat, mengubah, mengarsipkan, dan menghapus Standar Operasional Prosedur (SOP) sekolah.',
    12
  )
on conflict (code) do update
  set name = excluded.name,
      description = excluded.description,
      sort_order = excluded.sort_order;

insert into public.position_permissions (position_id, permission_code)
select p.id, 'sop.kelola'
from public.positions p
where p.code = 'kepala_sekolah'
on conflict do nothing;

-- 2. Tabel public.school_sops
create table if not exists public.school_sops (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9][A-Z0-9._-]{1,29}$'),
  title text not null check (char_length(btrim(title)) between 3 and 180),
  category text not null default 'kepemimpinan' check (
    category in (
      'kepemimpinan',
      'akademik',
      'kesiswaan',
      'kepegawaian',
      'keuangan',
      'sarpras',
      'humas_spmb',
      'tahfidz',
      'keadaan_darurat'
    )
  ),
  summary text check (summary is null or char_length(btrim(summary)) <= 500),
  legal_basis text check (legal_basis is null or char_length(btrim(legal_basis)) <= 500),
  responsible_party text check (responsible_party is null or char_length(btrim(responsible_party)) <= 150),
  content text not null check (char_length(btrim(content)) between 10 and 20000),
  version text not null default '1.0' check (char_length(btrim(version)) between 1 and 20),
  effective_date date not null default ((now() at time zone 'Asia/Jakarta')::date),
  review_date date check (review_date is null or review_date >= effective_date),
  status text not null default 'active' check (status in ('draft', 'active', 'archived')),
  attachment_path text check (
    attachment_path is null
    or (
      attachment_path not like '%..%'
      and attachment_path not like '%//%'
      and char_length(attachment_path) <= 300
    )
  ),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_school_sops_category_status
  on public.school_sops (category, status);
create index if not exists idx_school_sops_effective_date
  on public.school_sops (effective_date desc);
create index if not exists idx_school_sops_created_by
  on public.school_sops (created_by);
create index if not exists idx_school_sops_updated_by
  on public.school_sops (updated_by);

drop trigger if exists set_school_sops_updated_at on public.school_sops;
create trigger set_school_sops_updated_at
  before update on public.school_sops
  for each row execute function public.handle_updated_at();

create or replace function public.enforce_school_sops_integrity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- Izinkan FK ON DELETE SET NULL saat profil pembuat/pengubah dihapus.
  if tg_op = 'UPDATE'
     and (
       (old.created_by is not null and new.created_by is null)
       or (old.updated_by is not null and new.updated_by is null)
     )
     and (to_jsonb(new) - 'created_by' - 'updated_by' - 'updated_at')
       = (to_jsonb(old) - 'created_by' - 'updated_by' - 'updated_at') then
    return new;
  end if;

  new.code := upper(btrim(new.code));
  new.title := btrim(new.title);
  new.version := btrim(new.version);
  new.content := btrim(new.content);
  new.summary := nullif(btrim(new.summary), '');
  new.legal_basis := nullif(btrim(new.legal_basis), '');
  new.responsible_party := nullif(btrim(new.responsible_party), '');
  new.attachment_path := nullif(btrim(new.attachment_path), '');

  if new.attachment_path is not null then
    if left(new.attachment_path, length(new.id::text) + 1) <> new.id::text || '/'
       or length(new.attachment_path) <= length(new.id::text) + 1
       or new.attachment_path like '%..%'
       or new.attachment_path like '%//%' then
      raise exception 'Path lampiran SOP tidak valid.' using errcode = 'P0001';
    end if;
  end if;

  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.created_by := auth.uid();
      new.updated_by := auth.uid();
    end if;
    return new;
  end if;

  new.created_by := old.created_by;
  if auth.uid() is not null then
    new.updated_by := auth.uid();
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_school_sops_integrity() from public, anon, authenticated;

drop trigger if exists enforce_school_sops_integrity on public.school_sops;
create trigger enforce_school_sops_integrity
  before insert or update on public.school_sops
  for each row execute function public.enforce_school_sops_integrity();

-- 3. RLS & hak akses
alter table public.school_sops enable row level security;

revoke all on public.school_sops from public, anon;
grant select, insert, update, delete on public.school_sops to authenticated;

drop policy if exists "School sops leadership select" on public.school_sops;
create policy "School sops leadership select"
  on public.school_sops for select
  to authenticated
  using (
    (select public.has_permission('sop.kelola'))
    or (status = 'active' and (select public.has_permission('laporan.lihat_semua')))
  );

drop policy if exists "School sops manage insert" on public.school_sops;
create policy "School sops manage insert"
  on public.school_sops for insert
  to authenticated
  with check ((select public.has_permission('sop.kelola')));

drop policy if exists "School sops manage update" on public.school_sops;
create policy "School sops manage update"
  on public.school_sops for update
  to authenticated
  using ((select public.has_permission('sop.kelola')))
  with check ((select public.has_permission('sop.kelola')));

drop policy if exists "School sops manage delete" on public.school_sops;
create policy "School sops manage delete"
  on public.school_sops for delete
  to authenticated
  using ((select public.has_permission('sop.kelola')));

-- 4. Bucket storage privat untuk lampiran PDF SOP (maks. 10 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sop-files', 'sop-files', false, 10485760, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = 10485760,
      allowed_mime_types = array['application/pdf'];

-- 5. Seed awal 8 SOP inti SDIT Fajar
insert into public.school_sops (
  code, title, category, summary, legal_basis, responsible_party,
  content, version, effective_date, review_date, status
)
values
  (
    'SOP-KS-001',
    'Penetapan Tahun Ajaran, Semester & Kenaikan Kelas',
    'akademik',
    'Menjamin transisi tahun ajaran, semester, penugasan mengajar, serta kenaikan kelas/kelulusan murid berjalan tertib tanpa kehilangan arsip.',
    'Kalender Pendidikan Dinas Pendidikan Kota Depok & Kebijakan Kurikulum SDIT Fajar.',
    'Kepala Sekolah & Admin Akademik',
    $$## Prosedur Pelaksanaan

1. **Persiapan Periode Baru**: Admin dan Kepala Sekolah menyusun rancangan tahun ajaran, tanggal mulai–selesai semester Ganjil/Genap, dan struktur rombel minimal 2 minggu sebelum periode baru dimulai.
2. **Penetapan Wali Kelas & Penugasan**: Lakukan penyalinan rombel dari tahun ajaran sebelumnya bila diperlukan, tetapkan **wali kelas** (maksimal 1 rombel per guru per tahun ajaran), ruang kelas tetap (kategori Ruang Kelas di Sarana Prasarana), dan **penugasan mengajar**.
3. **Kenaikan Kelas & Kelulusan**: Proses pemindahan murid ke rombel tingkat berikutnya atau status lulus melalui fitur transisi periode setelah nilai akhir semester tuntas dan rapat dewan guru selesai.
4. **Aktivasi Periode**: Admin/Super Admin mengaktifkan tahun ajaran atau semester baru. Sistem otomatis mempertahankan seluruh data periode lama sebagai arsip.
5. **Validasi Pasca-Transisi**: Kepala Sekolah meninjau Panel Pimpinan, jadwal pelajaran bebas bentrok, dan pengaturan presensi akhir pekan (otomatis nonaktif pada tahun ajaran baru).$$,
    '1.0',
    '2026-07-13',
    '2027-07-13',
    'active'
  ),
  (
    'SOP-KS-002',
    'Supervisi Akademik & Evaluasi Pembelajaran Guru',
    'kepemimpinan',
    'Menstandarkan pembinaan mutu pembelajaran, kelengkapan materi/tugas digital, serta tindak lanjut peningkatan kompetensi guru.',
    'Permendikbudristek tentang Standar Proses & Program Kerja Tahunan Kepala Sekolah SDIT Fajar.',
    'Kepala Sekolah & Wakil Kepala Sekolah',
    $$## Prosedur Pelaksanaan

1. **Penyusunan Jadwal Supervisi**: Awal setiap semester, Kepala Sekolah menyusun jadwal supervisi kelas dan telaah perangkat ajar untuk seluruh guru aktif.
2. **Pemantauan Dashboard Akademik**: Sebelum observasi kelas, periksa keterlaksanaan materi, tugas, persentase pengumpulan, rata-rata nilai, serta kehadiran murid melalui **Panel Pimpinan** di `/dashboard/guru`.
3. **Observasi & Catatan Pembinaan**: Laksanakan kunjungan kelas menggunakan rubrik pedagogik, nilai adab Islami, penguasaan materi, dan interaksi murid.
4. **Umpan Balik & Coaching**: Sampaikan hasil supervisi secara konstruktif maksimal 3 hari kerja setelah observasi dan sepakati rencana perbaikan terukur.
5. **Evaluasi Akhir Semester**: Rangkum capaian seluruh guru sebagai bahan rapat kerja, pengembangan kompetensi, dan pertimbangan penugasan semester berikutnya.$$,
    '1.0',
    '2026-07-13',
    '2027-07-13',
    'active'
  ),
  (
    'SOP-KS-003',
    'Persetujuan Perizinan & Koreksi Presensi Guru',
    'kepegawaian',
    'Mengatur mekanisme verifikasi pengajuan izin, cuti, sakit, koreksi keterlambatan, serta pembukaan presensi akhir pekan bagi guru.',
    'Tata Tertib Kepegawaian SDIT Fajar.',
    'Kepala Sekolah',
    $$## Prosedur Pelaksanaan

1. **Pemeriksaan Pengajuan Perizinan**: Periksa setiap pengajuan izin/cuti/sakit guru di menu **Perizinan**, termasuk lampiran bukti (mis. surat dokter) dan kesiapan guru pengganti.
2. **Penetapan Keputusan**: Setujui atau tolak pengajuan maksimal 1×24 jam pada hari kerja dengan menyertakan catatan jelas apabila ditolak.
3. **Koreksi Absen Terlambat**: Tinjau pengajuan koreksi absen di menu **Presensi Guru**. Sesuai kebijakan keamanan sistem, pejabat tidak diperkenankan menyetujui koreksi milik sendiri (anti *self-approval*).
4. **Presensi Akhir Pekan**: Buka fitur **Presensi Akhir Pekan** hanya saat terdapat kegiatan resmi sekolah (mis. rapat kerja, pelatihan, atau acara sekolah) beserta keterangan kegiatan yang jelas, lalu tutup kembali setelah selesai.
5. **Rekap Bulanan**: Unduh **Rekap Presensi Guru** (.xlsx) pada akhir bulan sebagai dasar evaluasi kedisiplinan dan administrasi kepegawaian.$$,
    '1.0',
    '2026-07-13',
    '2027-07-13',
    'active'
  ),
  (
    'SOP-KS-004',
    'Pembinaan Kedisiplinan, Prestasi & Penanganan Pelanggaran Murid',
    'kesiswaan',
    'Memberikan pedoman pembinaan karakter adab sebelum ilmu, apresiasi prestasi murid, serta penanganan pelanggaran secara mendidik.',
    'Pedoman Tata Tertib Murid & Kebijakan Sekolah Ramah Anak SDIT Fajar.',
    'Kepala Sekolah, Wali Kelas & Dewan Guru',
    $$## Prosedur Pelaksanaan

1. **Apresiasi Prestasi**: Setiap prestasi akademik, tahfidz, maupun non-akademik dicatat guru/admin di menu **Siswa Berprestasi** lengkap dengan tingkat kejuaraan dan dokumentasi/piagam.
2. **Pencatatan Pelanggaran**: Guru mencatat pelanggaran berdasarkan kategori (**Ringan**, **Sedang**, **Berat**), poin, kronologi objektif, dan tindakan pembinaan di menu **Pelanggaran Siswa**.
3. **Tindak Lanjut Berjenjang**:
   - **Ringan**: Nasihat langsung, pembiasaan adab, dan pemantauan oleh wali kelas.
   - **Sedang**: Pendampingan intensif bersama orang tua/wali murid dan perjanjian pembinaan tertulis.
   - **Berat**: Pemanggilan resmi wali murid oleh Kepala Sekolah dan keputusan pembinaan lanjutan bersama Yayasan.
4. **Evaluasi Poin Berkala**: Total poin pelanggaran dipantau per tahun ajaran aktif dengan mengedepankan prinsip edukatif, kerahasiaan data murid, dan komunikasi santun bersama wali murid.$$,
    '1.0',
    '2026-07-13',
    '2027-07-13',
    'active'
  ),
  (
    'SOP-KS-005',
    'Pengawasan Program Tahsin, Tahfidz & Tilawah Al-Qur''an',
    'tahfidz',
    'Menjamin mutu pembinaan bacaan (tahsin/tilawah) dan hafalan Al-Qur''an (tahfidz) sesuai target minimal kelulusan SDIT Fajar.',
    'Kurikulum Khas Islam Terpadu & Target Hafalan SDIT Fajar.',
    'Kepala Sekolah & Koordinator Tahfidz',
    $$## Prosedur Pelaksanaan

1. **Pemetaan Pengajar & Binaan**: Koordinator Tahfidz bersama Kepala Sekolah memetakan pengajar tahsin dan pembagian murid binaan lintas rombel (1 murid = 1 pengajar tahsin aktif).
2. **Pencatatan Setoran Rutin**: Seluruh setoran tahfidz, tahsin, dan tilawah wajib dicatat pada menu **Tahsin & Tahfidz** lengkap dengan nilai aspek (tajwid, makhraj, kelancaran) dan predikat.
3. **Monitoring Bulanan**: Kepala Sekolah mengevaluasi capaian hafalan, kelancaran bacaan, serta murid yang membutuhkan pendampingan khusus bersama Koordinator Tahfidz.
4. **Komunikasi Wali Murid**: Wali kelas dan pengajar mendorong muraja'ah harian di rumah melalui laporan perkembangan hafalan yang dapat dipantau wali murid dari portal dashboard.
5. **Uji Tasmi' & Kelulusan Target**: Jadwalkan evaluasi berkala per semester dan ujian tasmi' akhir jenjang sesuai target sekolah.$$,
    '1.0',
    '2026-07-13',
    '2027-07-13',
    'active'
  ),
  (
    'SOP-KS-006',
    'Pengawasan Keuangan, Verifikasi Tagihan & Tabungan Siswa',
    'keuangan',
    'Menjaga akuntabilitas, transparansi, dan pemisahan tugas pada pengelolaan tagihan SPP/iuran sekolah serta tabungan murid.',
    'Kebijakan Keuangan Yayasan & Pemisahan Tugas Internal SDIT Fajar.',
    'Kepala Sekolah & Bendahara Sekolah',
    $$## Prosedur Pelaksanaan

1. **Pemisahan Tugas (*Segregation of Duties*)**: Pengaturan rekening sekolah dikelola Super Admin, verifikasi pembayaran dilakukan Bendahara/Admin, dan pencatatan tabungan hanya oleh Wali Kelas rombelnya. Kepala Sekolah menjalankan fungsi pengawasan (hanya lihat).
2. **Verifikasi Bukti Transfer**: Bendahara memverifikasi bukti transfer wali murid sesuai nominal dan tanggal transfer asli sebelum menekan persetujuan agar kuitansi resmi terbit otomatis.
3. **Pembayaran Tunai**: Setiap pembayaran tunai dicatat segera di sistem dengan catatan jelas dan diserahkan kuitansi resmi kepada wali murid.
4. **Monitoring Tabungan Siswa**: Kepala Sekolah memantau rekap tabungan seluruh rombel secara berkala melalui menu **Tabungan Siswa** dan memastikan saldo per murid selalu sesuai bukti fisik.
5. **Rekonsiliasi Bulanan**: Ekspor rekap tagihan CSV/laporan kas setiap akhir bulan dan laporkan kepada Yayasan.$$,
    '1.0',
    '2026-07-13',
    '2027-07-13',
    'active'
  ),
  (
    'SOP-KS-007',
    'Penerimaan Peserta Didik Baru (SPMB) & Promosi Murid',
    'humas_spmb',
    'Mengatur alur gelombang pendaftaran daring, verifikasi berkas calon murid, observasi, penetapan kelulusan, hingga promosi menjadi murid aktif.',
    'Petunjuk Teknis SPMB SDIT Fajar & Kebijakan Kuota Rombel.',
    'Kepala Sekolah & Panitia SPMB',
    $$## Prosedur Pelaksanaan

1. **Penetapan Gelombang & Kuota**: Kepala Sekolah bersama Admin menetapkan jadwal gelombang pendaftaran, kuota kursi, biaya formulir, dan tanggal observasi/pengumuman.
2. **Verifikasi Berkas Pendaftar**: Panitia SPMB memeriksa kelengkapan data dan dokumen privat pendaftar (KK, Akta Kelahiran, pas foto, KTP orang tua, dan berkas pendukung) di menu **Verifikasi SPMB**.
3. **Observasi & Penetapan Status**: Setelah sesi observasi calon murid selesai, Kepala Sekolah mengesahkan hasil seleksi sebelum panitia menetapkan status **Diterima / Ditolak**.
4. **Promosi Menjadi Murid Aktif**: Calon murid yang diterima dan telah menyelesaikan administrasi dipromosikan ke rombel tahun ajaran baru sehingga akun murid & wali murid terbit otomatis.
5. **Laporan Penutupan Gelombang**: Rekap jumlah pendaftar, diterima, dan kapasitas ruang kelas sebagai bahan perencanaan tahun ajaran berikutnya.$$,
    '1.0',
    '2026-07-13',
    '2027-07-13',
    'active'
  ),
  (
    'SOP-KS-008',
    'Pengelolaan Sarana Prasarana, K3 & Tanggap Darurat Sekolah',
    'sarpras',
    'Memastikan ruang belajar, fasilitas penunjang, kebersihan, keselamatan kerja (K3), dan kesiapsiagaan darurat terjaga dengan baik.',
    'Standar Sarana & Prasarana Pendidikan serta Pedoman K3 Sekolah.',
    'Kepala Sekolah, Admin & Penanggung Jawab Sarpras',
    $$## Prosedur Pelaksanaan

1. **Pemutakhiran Data Sarpras**: Seluruh ruang dan fasilitas sekolah dicatat pada menu **Sarana Prasarana → Data Sarana Prasarana** lengkap dengan kategori, kondisi, luas, kapasitas, dan lokasi.
2. **Integrasi Ruang Kelas & Jadwal**: Ruang kategori *Ruang Kelas* ditautkan ke **Rombel & Kelas** dan **Jadwal Pelajaran** agar bebas bentrok pemakaian ruangan.
3. **Inspeksi Kondisi Berkala**: Lakukan pemeriksaan kondisi bangunan, kelistrikan, sanitasi, P3K, dan keamanan area bermain minimal 1 kali setiap awal semester.
4. **Tindak Lanjut Kerusakan**: Segera perbarui status menjadi *Rusak Ringan/Sedang/Berat* apabila ditemukan kerusakan. Prioritaskan perbaikan fasilitas yang berdampak langsung pada keselamatan murid.
5. **Prosedur Tanggap Darurat**: Pastikan jalur evakuasi, titik kumpul di lapangan utama, kotak P3K di UKS, dan kontak darurat mudah diakses seluruh guru dan staf.$$,
    '1.0',
    '2026-07-13',
    '2027-07-13',
    'active'
  )
on conflict (code) do nothing;

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu)
-- ------------------------------------------------------------------------------
--   drop trigger if exists enforce_school_sops_integrity on public.school_sops;
--   drop trigger if exists set_school_sops_updated_at on public.school_sops;
--   drop function if exists public.enforce_school_sops_integrity();
--   drop table if exists public.school_sops;
--   delete from public.position_permissions where permission_code = 'sop.kelola';
--   delete from public.permissions where code = 'sop.kelola';
--   -- Hapus objek di bucket 'sop-files' lalu hapus bucket jika diperlukan.
-- ==============================================================================
