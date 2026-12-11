-- ==============================================================================
-- 030 - GURU KELOLA JABATAN TIDAK BISA MENAIKKAN HAK AKSESNYA SENDIRI
-- Policy tulis positions / position_permissions / teacher_positions hanya
-- mensyaratkan has_permission('jabatan.kelola'). Guru yang punya izin itu bisa:
--   * menambah permission apa pun ke jabatan yang ia pegang,
--   * mengaktifkan kembali jabatan miliknya yang dinonaktifkan admin,
--   * menugaskan jabatan apa pun (termasuk jabatan baru buatannya) ke dirinya.
--
-- Aturan baru (admin & super admin tidak berubah): guru ber-jabatan.kelola tidak
-- boleh menulis jabatan yang pernah/sedang ia pegang, maupun baris
-- teacher_positions miliknya sendiri. Ia tetap bisa mengelola jabatan & penugasan
-- guru lain. position.actions.ts menerapkan aturan yang sama dengan pesan jelas.
-- Aman diulang.
-- ==============================================================================

-- true bila guru yang login pernah/sedang memegang jabatan ini (aktif atau tidak).
create or replace function public.holds_position(p_position_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.teacher_positions tp
    where tp.position_id = p_position_id
      and tp.teacher_id = public.current_teacher_id()
  );
$$;
revoke all on function public.holds_position(uuid) from public, anon;
grant execute on function public.holds_position(uuid) to authenticated;

alter policy "Position permissions write" on public.position_permissions
  using (public.has_permission('jabatan.kelola')
         and ((select public.is_admin_or_super()) or not public.holds_position(position_id)))
  with check (public.has_permission('jabatan.kelola')
         and ((select public.is_admin_or_super()) or not public.holds_position(position_id)));

alter policy "Positions admin write" on public.positions
  using (public.has_permission('jabatan.kelola')
         and ((select public.is_admin_or_super()) or not public.holds_position(id)))
  with check (public.has_permission('jabatan.kelola')
         and ((select public.is_admin_or_super()) or not public.holds_position(id)));

alter policy "Teacher positions admin write" on public.teacher_positions
  using (public.has_permission('jabatan.kelola')
         and ((select public.is_admin_or_super()) or teacher_id is distinct from (select public.current_teacher_id())))
  with check (public.has_permission('jabatan.kelola')
         and ((select public.is_admin_or_super()) or teacher_id is distinct from (select public.current_teacher_id())));
