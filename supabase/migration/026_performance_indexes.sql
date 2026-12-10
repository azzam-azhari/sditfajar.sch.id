-- ==============================================================================
-- 026 - INDEX UNTUK KOLOM FILTER, URUTAN, RLS, DAN FOREIGN KEY
-- Dasar: query aplikasi (.eq/.order) dan policy RLS yang memfilter kolom ini,
-- plus advisor Supabase "unindexed_foreign_keys". Index lama yang kolom pertamanya
-- berbeda (mis. assignments (classroom_id, ...)) tidak bisa melayani filter teacher_id.
--
-- Hanya menambah index; tidak mengubah data atau perilaku. Tabel sekolah masih kecil,
-- jadi CREATE INDEX biasa (kunci tulis singkat) aman dijalankan di jam sepi.
-- Aman dijalankan ulang (IF NOT EXISTS).
-- Rollback: DROP INDEX IF EXISTS untuk setiap nama di bawah.
-- ==============================================================================

-- LMS: daftar milik guru (guru/tugas, guru/materi, beranda guru) + RLS teacher_id
create index if not exists idx_assignments_teacher on public.assignments (teacher_id);
create index if not exists idx_materials_teacher on public.materials (teacher_id);
create index if not exists idx_assignment_submissions_graded_by on public.assignment_submissions (graded_by);

-- Nilai: guru/nilai memfilter rombel + mapel + semester; RLS memakai teacher_id
create index if not exists idx_grades_scope on public.grades (classroom_id, subject_id, semester_id);
create index if not exists idx_grades_teacher on public.grades (teacher_id);

-- Presensi murid: per jadwal (presensi-siswa) dan rentang tanggal (panel kepala sekolah)
create index if not exists idx_student_attendance_schedule on public.student_attendances (schedule_id, attendance_date);
create index if not exists idx_student_attendance_date on public.student_attendances (attendance_date);

-- Penugasan & jabatan: filter per rombel / per jabatan tanpa teacher_id di depan
create index if not exists idx_teaching_assignments_classroom on public.teaching_assignments (classroom_id, semester_id);
create index if not exists idx_teacher_positions_position on public.teacher_positions (position_id);
create index if not exists idx_teacher_positions_classroom on public.teacher_positions (classroom_id);

-- Keuangan & marketplace
create index if not exists idx_invoices_marketplace_order on public.payment_invoices (marketplace_order_id);
create index if not exists idx_invoices_created_at on public.payment_invoices (created_at desc);
create index if not exists idx_payment_proofs_parent on public.payment_proofs (parent_id);
create index if not exists idx_receipts_transaction on public.payment_receipts (transaction_id);
create index if not exists idx_marketplace_orders_student on public.marketplace_orders (student_id);
create index if not exists idx_order_items_product on public.marketplace_order_items (product_id);

-- SPMB: cek status publik mencari per nomor HP; daftar admin diurutkan created_at
create index if not exists idx_registration_parent_phone on public.student_registration_applications (parent_phone);
create index if not exists idx_registration_father_phone on public.student_registration_applications (father_phone);
create index if not exists idx_registration_mother_phone on public.student_registration_applications (mother_phone);
create index if not exists idx_registration_created_at on public.student_registration_applications (created_at desc);

-- Setoran Al-Qur'an: RLS & daftar guru memfilter teacher_id
create index if not exists idx_tahfidz_teacher on public.tahfidz_records (teacher_id, record_date desc);
create index if not exists idx_tahsin_records_teacher on public.tahsin_records (teacher_id, record_date desc);
create index if not exists idx_tilawah_records_teacher on public.tilawah_records (teacher_id, record_date desc);

-- Perizinan guru: guru pengganti (FK ON DELETE RESTRICT) dan urutan daftar
create index if not exists idx_teacher_leave_substitute on public.teacher_leave_requests (substitute_teacher_id);
create index if not exists idx_teacher_leave_created_at on public.teacher_leave_requests (created_at desc);

-- Login dengan nomor HP
create index if not exists idx_profiles_phone on public.profiles (phone);

-- Pengumuman: RLS created_by + FK sasaran
create index if not exists idx_announcements_created_by on public.announcements (created_by);
create index if not exists idx_announcements_classroom on public.announcements (classroom_id);
create index if not exists idx_announcements_student on public.announcements (student_id);
