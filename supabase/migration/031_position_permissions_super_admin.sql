-- ==============================================================================
-- 031 - HAK AKSES JABATAN HANYA DIATUR SUPER ADMIN
-- Policy "Position permissions write" (012, diperketat di 030) mengizinkan siapa pun
-- yang punya permission jabatan.kelola menulis position_permissions, kecuali guru
-- untuk jabatan yang ia pegang sendiri. Admin dan guru pemegang jabatan.kelola masih
-- bisa memberi jabatan lain hak akses apa pun.
--
-- Sekarang hanya super admin yang boleh menulis position_permissions.
-- Server Action (src/actions/position.actions.ts) menegakkan aturan yang sama.
-- Tidak berubah: policy baca position_permissions, serta policy tulis positions
-- dan teacher_positions (tetap has_permission('jabatan.kelola')).
-- Diterapkan ke database dengan nama "position_permissions_super_admin".
-- Aman dijalankan ulang (idempotent).
-- Rollback (kembali ke definisi 030_position_no_self_escalation):
--   drop policy if exists "Position permissions write" on public.position_permissions;
--   create policy "Position permissions write" on public.position_permissions for all to authenticated
--     using (public.has_permission('jabatan.kelola')
--            and ((select public.is_admin_or_super()) or not public.holds_position(position_id)))
--     with check (public.has_permission('jabatan.kelola')
--            and ((select public.is_admin_or_super()) or not public.holds_position(position_id)));
-- ==============================================================================

drop policy if exists "Position permissions write" on public.position_permissions;
create policy "Position permissions write" on public.position_permissions for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
