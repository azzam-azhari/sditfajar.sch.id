# Migration Final — SDIT Fajar (project Supabase baru)

Folder ini berisi skema database dalam **bentuk akhir**, hasil perapian dari `supabase/migrations/` (000000–000021).
Dipakai untuk membangun project Supabase **baru yang masih kosong**. Folder `migrations/` lama tetap disimpan sebagai riwayat.

Yang dirapikan:
- Tidak ada lagi pola "buat lalu hapus": kolom `teachers.nip` tidak pernah dibuat; `teachers.nuptk` langsung `NOT NULL UNIQUE`.
  `students.nisn` tetap ada karena masih dipakai aplikasi.
- Kolom/constraint tambahan (fase 5–8) langsung masuk ke `CREATE TABLE`.
- Fungsi, trigger, dan policy hanya versi terakhir (policy lama yang sudah diganti tidak ikut).
- Perbaikan data lama (repair auth 009, normalisasi nomor HP 013, backfill `invoice_number`) dihapus karena database baru kosong.
- Nomor registrasi langsung format `SPMB-YYYY-XXXX`.

## Urutan menjalankan (wajib berurutan)

Jalankan di **Supabase Dashboard → SQL Editor** (satu file per query, klik Run), atau dengan `psql -f`.

| No | File | Isi |
|:-:|---|---|
| 1 | `001_extensions_enums_helpers.sql` | `pgcrypto`, 12 enum, `handle_updated_at()`, `current_profile_id()` |
| 2 | `002_core_tables.sql` | Profil, pengaturan sekolah, audit log, tahun ajaran, semester, kelas, jabatan, guru, murid, wali, rombel, mapel, jadwal, `login_attempts`, `rate_limit_hits` |
| 3 | `003_academic_lms_tables.sql` | Gelombang & pendaftaran SPMB, presensi, materi, tugas, pengumpulan, nilai, pengumuman, berita, tahfidz, riwayat import |
| 4 | `004_payment_marketplace_tables.sql` | Pengaturan pembayaran (transfer manual), produk, pesanan, tagihan, transaksi, kuitansi, `payment_proofs` |
| 5 | `005_functions_triggers.sql` | Helper role, trigger `updated_at` & integritas, RPC (import CSV, marketplace, pembayaran, rate limit) + grant |
| 6 | `006_rls_policies.sql` | RLS aktif di 41 tabel + seluruh policy |
| 7 | `007_storage.sql` | 5 bucket storage + policy bucket `images` |
| 8 | `008_function_privileges.sql` | Tutup akses RPC yang tidak perlu (fungsi trigger, helper RLS untuk anon, `log_audit_event`), `search_path` tetap |
| 9 | `009_sync_auth_users_to_profiles.sql` | Akun dari Dashboard → Authentication → Add user otomatis masuk `profiles` sebagai `super_admin` (akun buatan aplikasi dilewati) |
| 10 | `010_spmb_form_v2.sql` | Kolom formulir SPMB v2 (nama panggilan, hobi, prestasi, riwayat penyakit, pendidikan ortu, alamat ortu) + rekening biaya formulir SPMB di `payment_settings`. Sudah termasuk di 003/004 untuk database baru; wajib dijalankan pada database yang dibuat sebelum perubahan ini |
| 11 | `011_spmb_wave_number_and_acceptance.sql` | Nomor registrasi per gelombang `SPMB-<tahun TA>-G<n>-XXXX` (fungsi `generate_registration_number(uuid)` + tabel `admission_wave_counters`) dan kolom `promoted_at`/`promoted_student_id`: status `approved` kini berarti "Diterima", promosi ke murid aktif dicatat terpisah. **Wajib dijalankan sebelum deploy kode SPMB terbaru**; data `approved` lama otomatis ditandai sudah dipromosikan |
| 12 | `012_position_permissions.sql` | Permission per jabatan guru: tabel `permissions` (katalog tetap) + `position_permissions`, fungsi `has_permission(kode)` (admin/super admin = semua, guru = gabungan permission jabatan aktif), seed jabatan default + mappingnya, cek jabatan hardcode di fungsi & policy diganti `has_permission`, trigger jabatan hanya untuk role guru. **Wajib dijalankan sebelum deploy kode jabatan terbaru** |
| 13 | `013_weekend_attendance_note.sql` | Kolom `school_period_settings.teacher_weekend_attendance_note` (keterangan kegiatan akhir pekan, maks. 200 karakter) + trigger presensi guru menyalin keterangan itu ke `teacher_attendances.notes` saat Sabtu/Ahad. **Wajib dijalankan sebelum deploy kode presensi akhir pekan terbaru** |
| 14 | `014_teacher_leave_requests.sql` | Perizinan guru (izin/cuti/sakit): tabel `teacher_leave_requests` + trigger integritas (status & pemilik ditentukan server, pengajuan pemegang `perizinan.setujui` langsung disetujui), RLS, permission `perizinan.setujui` (default kepala sekolah), bucket privat `leave-files`. **Wajib dijalankan sebelum deploy kode Perizinan** |
| 15 | `015_teacher_attendance_flexible.sql` | Trigger presensi guru: batas check-out 14.30 dihapus (semua hari); Sabtu/Ahad check-in tanpa batas jam & selalu tepat/hadir; keterangan opsional dari guru digabung dengan keterangan kegiatan akhir pekan. **Wajib dijalankan sebelum deploy kode presensi terbaru** |
| 16 | `016_teacher_leave_overlap_guard.sql` | Perizinan guru: trigger menolak pengajuan baru yang tanggalnya beririsan dengan pengajuan `pending`/`approved` milik guru yang sama (dikunci per guru), constraint `chk_leave_max_range` (maks. 90 hari, `NOT VALID` untuk data lama). **Jalankan setelah 014** |
| 17 | `017_homeroom_sync_backfill.sql` | Sinkron data wali kelas lama: tiap rombel ber-wali kelas mendapat jabatan `wali_kelas` aktif untuk rombel itu, jabatan wali kelas ber-rombel yang tidak cocok dinonaktifkan. Tanpa perubahan skema, aman dijalankan ulang. **Jalankan setelah deploy kode sinkron wali kelas** |
| 18 | `018_homeroom_one_per_year.sql` | Index unik `uq_classrooms_homeroom_per_year`: satu guru maksimal wali 1 rombel per tahun ajaran. Berhenti dengan daftar bentrok bila data lama melanggar (tanpa mengubah data). **Jalankan setelah 017** |
| 19 | `019_attendance_allow_fk_set_null.sql` | Trigger presensi murid & guru mengizinkan UPDATE yang hanya mengosongkan `recorded_by` (FK `ON DELETE SET NULL` saat user pencatat dihapus); perubahan presensi lain tetap ditolak. Memperbaiki gagal hapus user "Presensi hari sebelumnya tidak dapat diubah" |
| 20 | `020_submission_allow_fk_set_null.sql` | Trigger pengumpulan tugas mengizinkan UPDATE yang hanya mengosongkan `graded_by` (FK `ON DELETE SET NULL` saat guru penilai dihapus); memperbaiki gagal hapus user "Tugas tidak ditemukan." |
| 21 | `021_spmb_position.sql` | Permission `spmb.kelola` + jabatan **SPMB**; RLS baca/ubah pendaftaran & berkas SPMB serta baca semua gelombang memakai `has_permission('spmb.kelola')` (hapus pendaftaran & kelola gelombang tetap admin) |
| 22 | `022_pengajar_tahsin.sql` | Jabatan **Pengajar Tahsin** (permission `tahsin.pengajar`): tabel `tahsin_students` (murid binaan lintas rombel, satu pengajar aktif per murid lewat index unik parsial) + RPC `assign_tahsin_student` (ambil/pindah murid secara atomik), tabel `tahsin_records` (setoran jilid + halaman), kolom nilai aspek (tajwid, makhraj, kelancaran 0–100) di `tahfidz_records`, `can_record_tahfidz` ditambah murid binaan tahsin, policy baca `students` untuk pengajar tahsin. **Wajib dijalankan sebelum deploy kode Pengajar Tahsin** |
| 23 | `023_tilawah_records.sql` | Tabel `tilawah_records`: catatan **bacaan Al-Qur'an** (rentang surah+ayat, boleh lintas surah) dengan nilai aspek & predikat. RLS sama dengan setoran tahsin lewat `can_record_tahfidz` (Pengajar Tahsin untuk murid binaannya, wali kelas, pengampu Tahfidz, koordinator); murid & wali dapat membaca. **Jalankan setelah 022** |
| 24 | `024_auth_sync_inactive_default.sql` | Keamanan: akun auth baru tanpa `user_metadata.role` (Add user di Dashboard **atau** sign-up publik) kini dibuat sebagai `super_admin` **nonaktif**; aktifkan manual dengan `update public.profiles set is_active = true ...` (contoh di kepala file). Tetap matikan "Allow new users to sign up" di Authentication. **Jalankan secepatnya** |
| 25 | `025_spmb_no_public_insert.sql` | Keamanan: hapus policy insert publik (anon) di `student_registration_applications` & `student_registration_documents`. Pendaftaran tetap jalan karena Server Action memakai service role. **Jalankan secepatnya** |
| 26 | `026_performance_indexes.sql` | Performa: 29 index untuk kolom filter/urutan/RLS/foreign key (tugas & materi per guru, nilai per rombel-mapel-semester, presensi per jadwal, keuangan, cek status SPMB per No. HP, setoran per guru, perizinan, login No. HP). Hanya menambah index; aman diulang. Jalankan di jam sepi |
| 27 | `027_rls_auth_uid_initplan.sql` | Performa: 23 policy RLS memakai `(select auth.uid())` agar dihitung sekali per query, bukan per baris. Hak akses tidak berubah; policy yang diubah dicetak sebagai NOTICE. Aman diulang |
| 28 | `028_invoice_recap.sql` | Performa: fungsi `invoice_recap()` menghitung filter, ringkasan, dan satu halaman rekap tagihan di database (SECURITY INVOKER, RLS tetap berlaku). Wajib sebelum kode pagination tagihan di-deploy. Hanya membaca; aman diulang |
| 29 | `029_audit_logs_no_client_insert.sql` | Keamanan: hapus policy insert `audit_logs` untuk `authenticated` agar audit tidak bisa dipalsukan. Audit kini ditulis `writeAudit()` (service role) dan fungsi SECURITY DEFINER. **Jalankan setelah kode writeAudit service role ter-deploy**. Aman diulang |
| 30 | `030_position_no_self_escalation.sql` | Keamanan: guru ber-`jabatan.kelola` tidak bisa mengubah jabatan yang ia pegang atau penugasan jabatannya sendiri (mencegah menaikkan hak akses sendiri). Admin/super admin tidak berubah. Aman diulang |
| 32 | `032_recap_functions.sql` | Performa: fungsi `tahfidz_recap`, `quran_latest_records`, dan `principal_class_recap` (SECURITY INVOKER, RLS tetap berlaku) agar halaman Tahfidz guru dan panel kepala sekolah tidak memuat seluruh riwayat untuk dihitung di aplikasi. Wajib dijalankan sebelum deploy kode yang memanggilnya. Aman diulang |
| 33 | `033_split_write_policies.sql` | Performa: policy tulis `FOR ALL` di 32 tabel dipecah menjadi INSERT/UPDATE/DELETE dan policy SELECT ganda digabung, sehingga tiap baca hanya dicek satu policy. Hak akses tidak berubah (lihat komentar di file). Aman diulang |
| 34 | `034_restore_admission_waves_spmb_read.sql` | Perbaikan: memulihkan dua policy baca `admission_waves` (publik + panitia SPMB) yang sempat digabung oleh versi awal 033 sehingga query anon gagal. Aman diulang |
| 35 | `035_student_savings.sql` | Tabungan murid: tabel `student_savings` (setoran maks. 1x/hari/murid, penarikan, saldo tidak boleh negatif per tahun ajaran), `can_manage_savings()` (hanya Wali Kelas rombelnya, tahun ajaran aktif), RLS baca untuk admin/kepala sekolah/wali kelas, fungsi `student_savings_recap`. **Wajib dijalankan sebelum deploy kode Tabungan Siswa**. Aman diulang |
| 36 | `036_import_siswa_active_year_classroom.sql` | Import murid (`import_csv_batch`): rombel dicari hanya pada tahun ajaran aktif (nama rombel hanya unik per tahun ajaran). **Jalankan sebelum admin memakai import murid**. Aman diulang |
| 37 | `037_savings_view_permission.sql` | Izin baru `tabungan.lihat` (Lihat Tabungan Siswa, hanya lihat): diberikan otomatis ke jabatan pemegang `laporan.lihat_semua`; policy baca `student_savings` memakai izin ini + wali kelas rombelnya. Tulis tetap hanya Wali Kelas. **Jalankan setelah 035 dan sebelum deploy kode izin ini**. Aman diulang |
| 38 | `038_import_wali_tanpa_anak.sql` | Import wali murid (`import_csv_batch`): baris tanpa `student_nis` hanya membuat akun wali (anak ditautkan manual), pekerjaan/alamat ikut disimpan. **Jalankan sebelum admin memakai import Excel wali murid**. Aman diulang |
| 39 | `039_savings_parent_read.sql` | Policy baca `student_savings` ditambah: wali murid boleh membaca tabungan anak yang tertaut (hanya baca). **Jalankan setelah 037 dan sebelum deploy halaman Tabungan Anak**. Aman diulang |
| 40 | `040_school_npsn.sql` | Kolom `school_settings.npsn` (8 digit) yang diatur di Pengaturan Super Admin; baris yang ada diisi `10814529`. **Jalankan sebelum deploy form NPSN**. Aman diulang |
| 41 | `041_semester_calendar.sql` | Membakukan nama semester jadi "Semester Ganjil/Genap" dengan tanggal sesuai kalender akademik (Ganjil 13 Jul–23 Des, Genap 11 Jan–25 Jun). Mengubah data semester yang ada. Aman diulang |
| 42 | `042_student_achievements_violations.sql` | Siswa Berprestasi & Pelanggaran Siswa: tabel `student_achievements` + `student_violations`, RLS (prestasi dibaca semua; pelanggaran dibaca staf, murid ybs, walinya; guru hanya mengubah catatannya sendiri), RPC `student_record_options` + `student_violation_recap`, bucket privat `achievement-photos`. **Wajib dijalankan sebelum deploy kode Prestasi & Pelanggaran**. Aman diulang |
| 43 | `043_teacher_attendance_corrections.sql` | Koreksi absen guru: tabel `teacher_attendance_corrections` + trigger integritas + trigger otomatis memperbarui `teacher_attendances` saat disetujui Kepala Sekolah (jalur internal `pg_trigger_depth() > 1`), RLS terpisah per operasi. **Wajib dijalankan sebelum deploy kode Koreksi Absen Guru**. Aman diulang |
| 44 | `044_position_permissions_sync.sql` | Sinkronisasi hak akses jabatan guru: tambah permission `presensi.kelola` (default Kepala Sekolah), rapikan `sort_order` & deskripsi `permissions`, sambungkan RLS tulis `academic_years` & `semesters` ke `periode.kelola`, dan ganti cek hardcode `kepala_sekolah` pada `teacher_attendance_corrections` ke `presensi.kelola`. **Wajib dijalankan sebelum deploy kode hak akses jabatan terbaru**. Aman diulang |
| 45 | `045_teacher_biodata_and_status.sql` | Perluasan data pribadi & kepegawaian guru: tambah kolom nama depan/belakang, gelar depan/belakang, jenis kelamin, status lengkap (7 opsi), status kepegawaian, NIY, TMT, pendidikan, keahlian, & sertifikasi/NRG pada `teachers` + backfill guru lama; buat tabel 1:1 `teacher_personal_data` (NIK, TTL, agama, status pernikahan, gol. darah, alamat KTP & domisili, kontak darurat) ber-RLS ketat (hanya admin/super admin & guru ybs). **Wajib dijalankan sebelum deploy kode Data Guru terbaru**. Aman diulang |
| 46 | `046_student_biodata_and_status.sql` | Perluasan data pribadi, akademik & kesehatan murid: tambah kolom nama panggilan, status murid (6 opsi), tanggal masuk, asal sekolah, KIP/PIP, hobi, & catatan khusus pada `students` + backfill status lama; buat tabel 1:1 `student_personal_data` (NIK, No. KK, No. Akta, agama, kewarganegaraan, urutan anak, jenis tinggal, transportasi, alamat KK & domisili, gol. darah, tinggi/berat, riwayat kesehatan/alergi, kebutuhan khusus) ber-RLS ketat (baca: admin/super admin, murid ybs, wali tertaut, wali kelas aktif; tulis: admin/super admin). **Wajib dijalankan sebelum deploy kode Data Murid terbaru**. Aman diulang |
| 47 | `047_parent_biodata_and_relations.sql` | Perluasan data pribadi, pekerjaan & ekonomi wali murid: tambah kolom `gender`, `workplace`, & `notes` pada `parents`; buat tabel 1:1 `parent_personal_data` (NIK unique parsial, TTL, agama, pendidikan terakhir, rentang penghasilan, No. HP alternatif, alamat KTP & domisili) + backfill `parents.address` lama ber-RLS ketat (baca: admin/super admin & wali pemilik; tulis: admin/super admin). **Wajib dijalankan sebelum deploy kode Data Wali Murid terbaru**. Aman diulang |
| 49 | `049_teacher_news_access.sql` | Akses berita sekolah untuk semua role guru: pecah policy SELECT `news_posts` menjadi `anon` (hanya `published`, tanpa memanggil `is_teacher()`) dan `authenticated` (semua berita termasuk draf bagi admin/super admin/guru; murid & wali hanya `published`), izinkan guru menambah/menerbitkan berita sebagai penulis dirinya sendiri serta mengubah/menghapus berita miliknya sendiri (admin/super admin tetap kelola semua), dan tambah index `idx_news_posts_author_id`. **Wajib dijalankan sebelum deploy kode Berita Sekolah terbaru**. Aman diulang |
| 53 | `053_academic_period_hardening.sql` | Hardening tahun ajaran & semester: partial unique index status aktif tunggal, trigger `enforce_academic_period_activation()` (hanya Admin/Super Admin yang boleh mengubah `is_active` & validasi `end_date > start_date`), trigger auto-seed + backfill `school_period_settings`, RPC atomik `activate_academic_year()` & `activate_semester()`, filter tahun ajaran aktif pada `has_permission()`, `has_teacher_position()`, dan `can_record_tahfidz()`, serta parameter opsional `p_academic_year_id` pada `invoice_recap()`. **Wajib dijalankan sebelum deploy kode periode terbaru**. Aman diulang |
| 54 | `054_homepage_contents.sql` | Konten beranda dinamis: tabel singleton `homepage_contents` untuk video YouTube, judul, dan deskripsi bagian Informasi Terkini di beranda publik. Baca publik (`anon`/`authenticated`); tulis hanya Admin & Super Admin (`is_admin_or_super()`). Termasuk seed awal video beranda saat ini. Aman diulang |
| 55 | `055_homepage_contents_watch_url.sql` | Kolom opsional `homepage_contents.youtube_watch_url` agar Admin & Super Admin dapat mengustomisasi URL tombol "Tonton di YouTube" (dengan validasi domain resmi YouTube). Aman diulang |

### Seed demo (opsional — jangan di produksi)

| No | File | Isi |
|:-:|---|---|
| 8 | `seed/001_demo_auth_users.sql` | 7 akun demo di `auth.users`/`auth.identities` + profil |
| 9 | `seed/002_demo_data.sql` | Jabatan, guru (NUPTK), murid, wali, rombel 3-A, jadwal, tagihan demo, gelombang SPMB |
| — | `seed/seed.sql` | **Seed lengkap mandiri** (cukup ini saja, tanpa 001–003): 8 akun demo + data contoh untuk semua tabel kecuali `audit_logs`, `login_attempts`, `rate_limit_hits`. Akun & login tertulis di kepala file |
| — | `seed/003_akun_login_awal.sql` | **Jalankan manual.** 4 akun login per role (murid NIS `123456789`, wali HP `089517795206`, guru `azzam@sditfajar.sch.id`/`ustahmad`, admin `admin@sditfajar.sch.id`/`admin`), password `sditfajar.sch.id`. Berdiri sendiri, tidak butuh seed 001/002 |

Password semua akun demo: `sditfajar.sch.id`. Hapus/ganti akun ini sebelum go-live (lihat `supabase/scripts/pre-golive-cleanup.sql`).

## Setelah migrasi

1. Perbarui `.env` aplikasi dengan URL, anon key, dan service role key project baru.
2. Atur Auth (Site URL, redirect URL) di Dashboard → Authentication → URL Configuration.
3. Buat akun super admin sungguhan bila tidak memakai seed, lalu aktifkan profilnya (lihat 024).
4. Matikan "Allow new users to sign up" di Dashboard → Authentication; semua akun dibuat oleh aplikasi atau admin.

## Checklist verifikasi

- [ ] Table Editor: 41 tabel di skema `public` (43 setelah 012), semua berlabel RLS enabled.
- [ ] (Setelah 012) `select * from public.permissions;` berisi 6 permission; login sebagai guru bendahara lalu `select public.has_permission('keuangan.verifikasi');` = true.
- [ ] `select column_name from information_schema.columns where table_name = 'teachers';` tidak berisi `nip`.
- [ ] Storage: 5 bucket — `images` (publik), `lms-files`, `registration-files`, `marketplace-files`, `payment-files` (privat).
- [ ] `select public.generate_registration_number('<id gelombang>');` menghasilkan `SPMB-<tahun TA>-G<n>-0001` (setelah 011).
- [ ] (Bila seed dijalankan) Authentication → Users berisi 7 akun terkonfirmasi dan login demo berhasil.
