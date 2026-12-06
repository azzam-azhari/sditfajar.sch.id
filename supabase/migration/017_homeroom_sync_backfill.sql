-- ==============================================================================
-- 017: Sinkron data wali kelas (rombel <-> jabatan guru)
-- ------------------------------------------------------------------------------
-- Sumber kebenaran: classrooms.homeroom_teacher_id. Jabatan wali_kelas di
-- teacher_positions yang punya classroom_id menjadi cerminnya (aplikasi menjaga
-- keduanya tetap sama sejak perubahan ini). Migrasi ini menyamakan data lama:
--   1. Rombel yang punya wali kelas -> pastikan guru tsb punya jabatan wali_kelas
--      aktif untuk rombel itu (tahun ajaran mengikuti rombel).
--   2. Jabatan wali_kelas ber-rombel milik guru yang bukan wali rombel tsb -> nonaktif.
-- Jabatan wali_kelas tanpa classroom_id (data lama) tidak diubah.
-- Aman dijalankan ulang. Tidak ada perubahan skema, jadi tidak perlu rollback skema.
-- ==============================================================================

do $$
declare
  v_position_id uuid;
begin
  select id into v_position_id from public.positions where code = 'wali_kelas';
  if v_position_id is null then
    raise notice 'Jabatan wali_kelas tidak ditemukan; tidak ada yang disinkronkan.';
    return;
  end if;

  -- 1a. Aktifkan kembali jabatan yang sudah ada untuk pasangan guru-rombel.
  update public.teacher_positions tp
     set is_active = true,
         academic_year_id = c.academic_year_id
    from public.classrooms c
   where c.homeroom_teacher_id = tp.teacher_id
     and tp.classroom_id = c.id
     and tp.position_id = v_position_id
     and (tp.is_active = false or tp.academic_year_id is distinct from c.academic_year_id);

  -- 1b. Buat jabatan untuk wali kelas yang belum punya barisnya.
  insert into public.teacher_positions (teacher_id, position_id, classroom_id, academic_year_id, is_active)
  select c.homeroom_teacher_id, v_position_id, c.id, c.academic_year_id, true
    from public.classrooms c
   where c.homeroom_teacher_id is not null
     and not exists (
       select 1 from public.teacher_positions tp
        where tp.teacher_id = c.homeroom_teacher_id
          and tp.position_id = v_position_id
          and tp.classroom_id = c.id
     );

  -- 2. Nonaktifkan jabatan wali_kelas ber-rombel yang tidak sesuai wali rombelnya.
  update public.teacher_positions tp
     set is_active = false
    from public.classrooms c
   where tp.classroom_id = c.id
     and tp.position_id = v_position_id
     and tp.is_active = true
     and c.homeroom_teacher_id is distinct from tp.teacher_id;
end $$;
