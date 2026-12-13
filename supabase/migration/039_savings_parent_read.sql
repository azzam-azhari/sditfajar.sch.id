-- ==============================================================================
-- 039 - WALI MURID DAPAT MELIHAT TABUNGAN ANAK
-- Policy baca student_savings (037) ditambah: wali murid yang tertaut ke murid
-- (parent_students) boleh membaca catatan tabungan anaknya. Hanya baca; tulis tetap
-- hanya Wali Kelas (can_manage_savings, 035). Aman dijalankan ulang.
-- Butuh: 035, 037.
-- Rollback: buat ulang policy "Student savings read" sesuai 037
--   (has_permission('tabungan.lihat') or is_my_homeroom(classroom_id)).
-- ==============================================================================

drop policy if exists "Student savings read" on public.student_savings;
create policy "Student savings read"
  on public.student_savings for select
  to authenticated
  using (
    public.has_permission('tabungan.lihat')
    or (select public.is_my_homeroom(classroom_id))
    or student_id in (
      select ps.student_id from public.parent_students ps
      where ps.parent_id = (select public.get_current_parent_id())
    )
  );
