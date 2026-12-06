-- ==============================================================================
-- 021: Jabatan "SPMB" — panitia penerimaan murid baru
-- ------------------------------------------------------------------------------
-- Permission baru spmb.kelola: melihat pendaftar, membuka berkas, memverifikasi
-- status/nilai observasi, dan mempromosikan pendaftar menjadi murid. Diberikan ke
-- jabatan baru "SPMB". RLS tabel SPMB kini memakai has_permission('spmb.kelola')
-- (admin & super admin tetap lolos karena has_permission memuat is_admin_or_super()).
-- Hapus pendaftaran & kelola gelombang tetap khusus admin.
-- Aman dijalankan ulang.
-- Rollback: kembalikan 3 policy registrasi di bawah ke public.is_admin_or_super() (lihat
-- 006_rls_policies.sql), drop policy "Admission waves spmb read", lalu
--   delete from public.positions where code = 'spmb';
--   delete from public.permissions where code = 'spmb.kelola';
-- ==============================================================================

insert into public.permissions (code, name, description, sort_order) values
  ('spmb.kelola', 'Kelola SPMB',
   'Melihat pendaftar SPMB, membuka berkas, memverifikasi status, dan mempromosikan pendaftar menjadi murid.', 8)
on conflict (code) do update
  set name = excluded.name, description = excluded.description, sort_order = excluded.sort_order;

insert into public.positions (code, name, category, description) values
  ('spmb', 'SPMB', 'administrasi', 'Panitia penerimaan murid baru (SPMB)')
on conflict (code) do nothing;

insert into public.position_permissions (position_id, permission_code)
select p.id, 'spmb.kelola' from public.positions p where p.code = 'spmb'
on conflict do nothing;

-- Policy publik gelombang tidak diubah (anon tidak boleh mengeksekusi has_permission);
-- panitia SPMB membaca semua gelombang lewat policy terpisah khusus authenticated.
drop policy if exists "Admission waves spmb read" on public.admission_waves;
create policy "Admission waves spmb read"
  on public.admission_waves for select
  to authenticated
  using (public.has_permission('spmb.kelola'));

drop policy if exists "Registration apps admin read" on public.student_registration_applications;
create policy "Registration apps admin read"
  on public.student_registration_applications for select
  to authenticated
  using (public.has_permission('spmb.kelola'));

drop policy if exists "Registration apps admin write" on public.student_registration_applications;
create policy "Registration apps admin write"
  on public.student_registration_applications for update
  to authenticated
  using (public.has_permission('spmb.kelola'))
  with check (public.has_permission('spmb.kelola'));

drop policy if exists "Registration docs admin read and write" on public.student_registration_documents;
create policy "Registration docs admin read and write"
  on public.student_registration_documents for all
  to authenticated
  using (public.has_permission('spmb.kelola'))
  with check (public.has_permission('spmb.kelola'));
