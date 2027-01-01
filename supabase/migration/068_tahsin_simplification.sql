-- ==============================================================================
-- 068 - PENYEDERHANAAN SISTEM TAHSIN (LABEL JABATAN & AKSES EDIT KOORDINATOR)
--
-- Catatan:
-- - Kode internal `tahfidz.koordinator` & `koordinator_tahfidz` dipertahankan
--   agar tidak memutus referensi/RLS lama; hanya nama tampilan & deskripsi
--   diselaraskan menjadi "Koordinator Tahsin" dan "Pengampu Tahsin".
-- - Tabel lama (`tahfidz_records`, `tilawah_records`) tidak dihapus agar data
--   historis tetap aman.
-- - Koordinator Tahsin diberi izin edit/hapus pada `tahsin_records` semua siswa.
-- ==============================================================================

update public.positions
set
  name = 'Koordinator Tahsin',
  description = 'Koordinator program tahsin untuk pemantauan seluruh siswa'
where code = 'koordinator_tahfidz';

update public.positions
set
  name = 'Pengampu Tahsin',
  description = 'Pengampu tahsin siswa binaan pilihan lintas rombel'
where code = 'pengajar_tahsin';

update public.permissions
set
  name = 'Koordinator Tahsin',
  description = 'Memantau, mencatat, dan mengubah data tahsin seluruh siswa.'
where code = 'tahfidz.koordinator';

update public.permissions
set
  name = 'Pengampu Tahsin',
  description = 'Memilih siswa binaan tahsin lintas rombel serta mencatat dan mengubah data tahsin mereka.'
where code = 'tahsin.pengajar';

drop policy if exists "Tahsin records write update" on public.tahsin_records;
create policy "Tahsin records write update"
  on public.tahsin_records for update
  to authenticated
  using (
    public.is_admin_or_super()
    or public.has_permission('tahfidz.koordinator')
    or (public.can_record_tahfidz(student_id) and teacher_id = (select auth.uid()))
  )
  with check (
    public.is_admin_or_super()
    or public.has_permission('tahfidz.koordinator')
    or (public.can_record_tahfidz(student_id) and teacher_id = (select auth.uid()))
  );

drop policy if exists "Tahsin records write delete" on public.tahsin_records;
create policy "Tahsin records write delete"
  on public.tahsin_records for delete
  to authenticated
  using (
    public.is_admin_or_super()
    or public.has_permission('tahfidz.koordinator')
    or (public.can_record_tahfidz(student_id) and teacher_id = (select auth.uid()))
  );
