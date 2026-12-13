-- ==============================================================================
-- 037 - IZIN "LIHAT TABUNGAN SISWA"
-- Izin baru tabungan.lihat: melihat tabungan murid seluruh rombel (hanya lihat).
-- Mencatat/mengubah/menghapus tetap hanya Wali Kelas rombelnya (can_manage_savings, 035).
-- Jabatan yang saat ini memegang laporan.lihat_semua (Kepala Sekolah, Wakil Kepala, dst.)
-- otomatis diberi izin ini agar akses mereka tidak berubah. Admin & super admin lolos
-- lewat has_permission(). Aman dijalankan ulang.
-- Butuh: 012 (permissions), 035 (student_savings).
-- Rollback: kembalikan policy baca ke definisi 035 (is_admin_or_super() or
--   has_permission('laporan.lihat_semua') or is_my_homeroom(classroom_id)), lalu
--   delete from public.permissions where code = 'tabungan.lihat';
-- ==============================================================================

insert into public.permissions (code, name, description, sort_order) values
  ('tabungan.lihat', 'Lihat Tabungan Siswa',
   'Melihat tabungan murid seluruh rombel (hanya lihat). Pencatatan hanya oleh Wali Kelas rombelnya.', 10)
on conflict (code) do update
  set name = excluded.name, description = excluded.description, sort_order = excluded.sort_order;

insert into public.position_permissions (position_id, permission_code)
select position_id, 'tabungan.lihat'
from public.position_permissions
where permission_code = 'laporan.lihat_semua'
on conflict do nothing;

drop policy if exists "Student savings read" on public.student_savings;
create policy "Student savings read"
  on public.student_savings for select
  to authenticated
  using (
    public.has_permission('tabungan.lihat')
    or (select public.is_my_homeroom(classroom_id))
  );
