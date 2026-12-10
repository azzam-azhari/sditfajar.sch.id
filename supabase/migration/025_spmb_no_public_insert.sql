-- ==============================================================================
-- 025 - PENDAFTARAN SPMB HANYA LEWAT SERVER ACTION
-- Policy "public insert" (006) mengizinkan anon menulis langsung ke
-- student_registration_applications / student_registration_documents lewat REST
-- dengan kolom apa pun (status, admin_notes, reviewed_by, ...), melewati honeypot,
-- rate limit, validasi zod, dan pengecekan berkas di submitRegistrationAction.
--
-- Server Action sudah memakai service role (src/actions/spmb.actions.ts, adminClient),
-- yang tidak terikat RLS, sehingga kedua policy ini tidak dibutuhkan aplikasi.
-- Policy admin/panitia (006, 021) tidak berubah.
-- Aman dijalankan ulang (idempotent).
-- Rollback: jalankan ulang blok "Registration apps public insert" dan
-- "Registration docs public insert" dari 006_rls_policies.sql.
-- ==============================================================================

drop policy if exists "Registration apps public insert" on public.student_registration_applications;
drop policy if exists "Registration docs public insert" on public.student_registration_documents;
