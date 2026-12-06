-- ==============================================================================
-- 018: Wali kelas maksimal 1 rombel per tahun ajaran
-- ------------------------------------------------------------------------------
-- Aplikasi sudah menolak penetapan yang bentrok; index unik ini jaring pengaman di
-- database. Bila data lama melanggar, migrasi berhenti dengan daftar bentroknya
-- (tidak ada data yang diubah). Kosongkan/ganti wali kelas rombel yang bentrok
-- lewat Data Tenaga Pendidik → Edit Data → Jabatan, lalu jalankan ulang.
-- Jalankan setelah 017. Rollback: drop index public.uq_classrooms_homeroom_per_year;
-- ==============================================================================

do $$
declare
  v_conflicts text;
begin
  select string_agg(
           format('%s (%s): %s', coalesce(p.name, t.id::text), ay.name, x.rombel),
           E'\n'
         )
    into v_conflicts
    from (
      select c.homeroom_teacher_id, c.academic_year_id, string_agg(c.name, ', ' order by c.name) as rombel
        from public.classrooms c
       where c.homeroom_teacher_id is not null
       group by c.homeroom_teacher_id, c.academic_year_id
      having count(*) > 1
    ) x
    join public.teachers t on t.id = x.homeroom_teacher_id
    left join public.profiles p on p.id = t.profile_id
    join public.academic_years ay on ay.id = x.academic_year_id;

  if v_conflicts is not null then
    raise exception E'Ada guru yang menjadi wali lebih dari 1 rombel dalam tahun ajaran yang sama:\n%', v_conflicts;
  end if;
end $$;

create unique index if not exists uq_classrooms_homeroom_per_year
  on public.classrooms (academic_year_id, homeroom_teacher_id)
  where homeroom_teacher_id is not null;
