-- ==============================================================================
-- 057 - RELASI SARANA PRASARANA (RUANG KELAS) KE JADWAL & ROMBEL
-- Menghubungkan schedules.facility_id dan classrooms.facility_id ke
-- public.school_facilities (khusus kategori 'ruang_kelas') tanpa melonggarkan
-- RLS school_facilities. Kolom schedules.room tetap ada sebagai salinan nama
-- ruang yang disinkronkan otomatis oleh trigger agar guru, murid, dan wali
-- tetap melihat nama ruang jadwal secara aman.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- ==============================================================================

-- 1. Kolom FK + covering index
alter table public.schedules
  add column if not exists facility_id uuid references public.school_facilities(id) on delete set null;

create index if not exists idx_schedules_facility_id
  on public.schedules (facility_id);

alter table public.classrooms
  add column if not exists facility_id uuid references public.school_facilities(id) on delete set null;

create index if not exists idx_classrooms_facility_id
  on public.classrooms (facility_id);

-- 2. Validasi & sinkronisasi ruang pada schedules (INSERT/UPDATE)
create or replace function public.sync_schedule_facility()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_name text;
  v_category text;
begin
  if new.facility_id is not null then
    select f.name, f.category
      into v_name, v_category
    from public.school_facilities f
    where f.id = new.facility_id;

    if not found or v_category <> 'ruang_kelas' then
      raise exception 'Ruang jadwal harus berasal dari Sarana Prasarana kategori Ruang Kelas.'
        using errcode = 'P0001';
    end if;

    new.room := v_name;
  else
    new.room := null;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_schedule_facility() from public, anon, authenticated;

drop trigger if exists sync_schedule_facility on public.schedules;
create trigger sync_schedule_facility
  before insert or update on public.schedules
  for each row execute function public.sync_schedule_facility();

-- 3. Validasi ruang kelas pada classrooms (INSERT/UPDATE)
create or replace function public.validate_classroom_facility()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.facility_id is not null
     and (tg_op = 'INSERT' or new.facility_id is distinct from old.facility_id) then
    if not exists (
      select 1
      from public.school_facilities f
      where f.id = new.facility_id
        and f.category = 'ruang_kelas'
    ) then
      raise exception 'Ruang kelas rombel harus berasal dari Sarana Prasarana kategori Ruang Kelas.'
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.validate_classroom_facility() from public, anon, authenticated;

drop trigger if exists validate_classroom_facility on public.classrooms;
create trigger validate_classroom_facility
  before insert or update on public.classrooms
  for each row execute function public.validate_classroom_facility();

-- 4. Cegah ubah kategori ruang_kelas saat masih dipakai di Rombel / Jadwal
create or replace function public.guard_facility_category_change()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if old.category = 'ruang_kelas' and new.category <> 'ruang_kelas' then
    if exists (select 1 from public.schedules where facility_id = old.id)
       or exists (select 1 from public.classrooms where facility_id = old.id) then
      raise exception 'Kategori tidak dapat diubah karena ruang kelas ini masih digunakan pada Rombel atau Jadwal Pelajaran.'
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.guard_facility_category_change() from public, anon, authenticated;

drop trigger if exists guard_facility_category_change on public.school_facilities;
create trigger guard_facility_category_change
  before update of category on public.school_facilities
  for each row execute function public.guard_facility_category_change();

-- 5. Sinkronkan perubahan nama school_facilities ke schedules.room
create or replace function public.sync_facility_name_to_schedules()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.name is distinct from old.name then
    update public.schedules
    set room = new.name
    where facility_id = new.id;
  end if;

  return null;
end;
$$;

revoke all on function public.sync_facility_name_to_schedules() from public, anon, authenticated;

drop trigger if exists sync_facility_name_to_schedules on public.school_facilities;
create trigger sync_facility_name_to_schedules
  after update of name on public.school_facilities
  for each row execute function public.sync_facility_name_to_schedules();

-- 6. Anti-bentrok jadwal: rombel, guru, atau ruang kelas pada tahun ajaran sama
create or replace function public.prevent_schedule_overlap()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_academic_year_id uuid;
begin
  select c.academic_year_id
    into v_academic_year_id
  from public.classrooms c
  where c.id = new.classroom_id;

  if exists (
    select 1
    from public.schedules s
    join public.classrooms c on c.id = s.classroom_id
    where s.id <> new.id
      and s.day_of_week = new.day_of_week
      and s.start_time < new.end_time
      and new.start_time < s.end_time
      and (
        s.classroom_id = new.classroom_id
        or (s.teacher_id = new.teacher_id and c.academic_year_id = v_academic_year_id)
        or (
          new.facility_id is not null
          and s.facility_id = new.facility_id
          and c.academic_year_id = v_academic_year_id
        )
      )
  ) then
    raise exception 'Jadwal bentrok dengan jadwal lain pada rombel, guru, atau ruang kelas yang sama.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.prevent_schedule_overlap() from public, anon, authenticated;

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu)
-- ------------------------------------------------------------------------------
--   drop trigger if exists sync_facility_name_to_schedules on public.school_facilities;
--   drop trigger if exists guard_facility_category_change on public.school_facilities;
--   drop trigger if exists validate_classroom_facility on public.classrooms;
--   drop trigger if exists sync_schedule_facility on public.schedules;
--   drop function if exists public.sync_facility_name_to_schedules();
--   drop function if exists public.guard_facility_category_change();
--   drop function if exists public.validate_classroom_facility();
--   drop function if exists public.sync_schedule_facility();
--   -- Pulihkan prevent_schedule_overlap() ke versi sebelumnya (tanpa cek facility_id).
--   drop index if exists idx_classrooms_facility_id;
--   drop index if exists idx_schedules_facility_id;
--   alter table public.classrooms drop column if exists facility_id;
--   alter table public.schedules drop column if exists facility_id;
-- ==============================================================================
