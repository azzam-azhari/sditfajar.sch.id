-- ==============================================================================
-- 061 - JADWAL PIKET GURU & SISWA
-- Membuat tabel teacher_duty_schedules (piket guru per tahun ajaran & hari) dan
-- student_duty_schedules (piket kebersihan siswa per rombel & hari).
-- Keamanan: RLS aktif, akses anon dicabut penuh, trigger SECURITY INVOKER.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- ==============================================================================

-- 1. Tabel public.teacher_duty_schedules
create table if not exists public.teacher_duty_schedules (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  shift text not null default 'seharian' check (shift in ('seharian', 'pagi', 'siang')),
  start_time time,
  end_time time,
  role_label text check (role_label is null or char_length(btrim(role_label)) <= 80),
  duty_area text check (duty_area is null or char_length(btrim(duty_area)) <= 120),
  notes text check (notes is null or char_length(btrim(notes)) <= 500),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teacher_duty_schedules_time_check check (
    (start_time is null and end_time is null)
    or (start_time is not null and end_time is not null and end_time > start_time)
  ),
  constraint teacher_duty_schedules_unique_day_teacher
    unique (academic_year_id, day_of_week, teacher_id)
);

create index if not exists idx_teacher_duty_year_day
  on public.teacher_duty_schedules (academic_year_id, day_of_week);
create index if not exists idx_teacher_duty_teacher_id
  on public.teacher_duty_schedules (teacher_id);
create index if not exists idx_teacher_duty_created_by
  on public.teacher_duty_schedules (created_by);
create index if not exists idx_teacher_duty_updated_by
  on public.teacher_duty_schedules (updated_by);

drop trigger if exists set_teacher_duty_schedules_updated_at on public.teacher_duty_schedules;
create trigger set_teacher_duty_schedules_updated_at
  before update on public.teacher_duty_schedules
  for each row execute function public.handle_updated_at();

create or replace function public.enforce_teacher_duty_schedules_integrity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- Izinkan FK ON DELETE SET NULL saat profil pembuat/pengubah dihapus.
  if tg_op = 'UPDATE'
     and (
       (old.created_by is not null and new.created_by is null)
       or (old.updated_by is not null and new.updated_by is null)
     )
     and (to_jsonb(new) - 'created_by' - 'updated_by' - 'updated_at')
       = (to_jsonb(old) - 'created_by' - 'updated_by' - 'updated_at') then
    return new;
  end if;

  new.role_label := nullif(btrim(new.role_label), '');
  new.duty_area := nullif(btrim(new.duty_area), '');
  new.notes := nullif(btrim(new.notes), '');

  if tg_op = 'INSERT' or new.teacher_id <> old.teacher_id then
    if not exists (
      select 1
      from public.teachers t
      where t.id = new.teacher_id
        and t.is_active = true
    ) then
      raise exception 'Guru yang dipilih tidak aktif atau tidak ditemukan.' using errcode = 'P0001';
    end if;
  end if;

  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.updated_by := auth.uid();
  else
    new.created_by := old.created_by;
    new.updated_by := coalesce(auth.uid(), old.updated_by);
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_teacher_duty_schedules_integrity() from public, anon, authenticated;

drop trigger if exists enforce_teacher_duty_schedules_integrity_trigger on public.teacher_duty_schedules;
create trigger enforce_teacher_duty_schedules_integrity_trigger
  before insert or update on public.teacher_duty_schedules
  for each row execute function public.enforce_teacher_duty_schedules_integrity();

alter table public.teacher_duty_schedules enable row level security;

revoke all on public.teacher_duty_schedules from public, anon;
grant select, insert, update, delete on public.teacher_duty_schedules to authenticated;

drop policy if exists "Teacher duty schedules read" on public.teacher_duty_schedules;
create policy "Teacher duty schedules read"
  on public.teacher_duty_schedules
  for select
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.is_teacher())
  );

drop policy if exists "Teacher duty schedules admin insert" on public.teacher_duty_schedules;
create policy "Teacher duty schedules admin insert"
  on public.teacher_duty_schedules
  for insert
  to authenticated
  with check ((select public.is_admin_or_super()));

drop policy if exists "Teacher duty schedules admin update" on public.teacher_duty_schedules;
create policy "Teacher duty schedules admin update"
  on public.teacher_duty_schedules
  for update
  to authenticated
  using ((select public.is_admin_or_super()))
  with check ((select public.is_admin_or_super()));

drop policy if exists "Teacher duty schedules admin delete" on public.teacher_duty_schedules;
create policy "Teacher duty schedules admin delete"
  on public.teacher_duty_schedules
  for delete
  to authenticated
  using ((select public.is_admin_or_super()));

-- 2. Tabel public.student_duty_schedules
create table if not exists public.student_duty_schedules (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  student_id uuid not null references public.students(id) on delete cascade,
  is_leader boolean not null default false,
  task_label text check (task_label is null or char_length(btrim(task_label)) <= 100),
  notes text check (notes is null or char_length(btrim(notes)) <= 300),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_duty_schedules_unique_day_student
    unique (classroom_id, day_of_week, student_id)
);

create index if not exists idx_student_duty_classroom_day
  on public.student_duty_schedules (classroom_id, day_of_week);
create index if not exists idx_student_duty_year
  on public.student_duty_schedules (academic_year_id);
create index if not exists idx_student_duty_student_id
  on public.student_duty_schedules (student_id);
create index if not exists idx_student_duty_created_by
  on public.student_duty_schedules (created_by);
create index if not exists idx_student_duty_updated_by
  on public.student_duty_schedules (updated_by);

drop trigger if exists set_student_duty_schedules_updated_at on public.student_duty_schedules;
create trigger set_student_duty_schedules_updated_at
  before update on public.student_duty_schedules
  for each row execute function public.handle_updated_at();

create or replace function public.enforce_student_duty_schedules_integrity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_year_id uuid;
begin
  -- Izinkan FK ON DELETE SET NULL saat profil pembuat/pengubah dihapus.
  if tg_op = 'UPDATE'
     and (
       (old.created_by is not null and new.created_by is null)
       or (old.updated_by is not null and new.updated_by is null)
     )
     and (to_jsonb(new) - 'created_by' - 'updated_by' - 'updated_at')
       = (to_jsonb(old) - 'created_by' - 'updated_by' - 'updated_at') then
    return new;
  end if;

  select c.academic_year_id into v_year_id
  from public.classrooms c
  where c.id = new.classroom_id;

  if not found then
    raise exception 'Rombel tidak ditemukan.' using errcode = 'P0001';
  end if;

  new.academic_year_id := v_year_id;

  if tg_op = 'INSERT' or new.classroom_id <> old.classroom_id or new.student_id <> old.student_id then
    if not exists (
      select 1
      from public.class_students cs
      where cs.classroom_id = new.classroom_id
        and cs.student_id = new.student_id
        and cs.status = 'active'
        and cs.left_at is null
    ) then
      raise exception 'Siswa bukan anggota aktif pada rombel yang dipilih.' using errcode = 'P0001';
    end if;
  end if;

  new.task_label := nullif(btrim(new.task_label), '');
  new.notes := nullif(btrim(new.notes), '');

  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.updated_by := auth.uid();
  else
    new.created_by := old.created_by;
    new.updated_by := coalesce(auth.uid(), old.updated_by);
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_student_duty_schedules_integrity() from public, anon, authenticated;

drop trigger if exists enforce_student_duty_schedules_integrity_trigger on public.student_duty_schedules;
create trigger enforce_student_duty_schedules_integrity_trigger
  before insert or update on public.student_duty_schedules
  for each row execute function public.enforce_student_duty_schedules_integrity();

alter table public.student_duty_schedules enable row level security;

revoke all on public.student_duty_schedules from public, anon;
grant select, insert, update, delete on public.student_duty_schedules to authenticated;

drop policy if exists "Student duty schedules read" on public.student_duty_schedules;
create policy "Student duty schedules read"
  on public.student_duty_schedules
  for select
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('laporan.lihat_semua'))
    or (select public.is_my_homeroom(classroom_id))
    or exists (
      select 1
      from public.class_students cs
      where cs.classroom_id = student_duty_schedules.classroom_id
        and cs.status = 'active'
        and cs.left_at is null
        and cs.student_id = (select public.get_current_student_id())
    )
    or exists (
      select 1
      from public.class_students cs
      join public.parent_students ps on ps.student_id = cs.student_id
      where cs.classroom_id = student_duty_schedules.classroom_id
        and cs.status = 'active'
        and cs.left_at is null
        and ps.parent_id = (select public.get_current_parent_id())
    )
  );

drop policy if exists "Student duty schedules write insert" on public.student_duty_schedules;
create policy "Student duty schedules write insert"
  on public.student_duty_schedules
  for insert
  to authenticated
  with check (
    (select public.is_admin_or_super())
    or (
      (select public.is_my_homeroom(classroom_id))
      and exists (
        select 1
        from public.classrooms c
        join public.academic_years ay on ay.id = c.academic_year_id
        where c.id = student_duty_schedules.classroom_id
          and ay.is_active = true
      )
    )
  );

drop policy if exists "Student duty schedules write update" on public.student_duty_schedules;
create policy "Student duty schedules write update"
  on public.student_duty_schedules
  for update
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (
      (select public.is_my_homeroom(classroom_id))
      and exists (
        select 1
        from public.classrooms c
        join public.academic_years ay on ay.id = c.academic_year_id
        where c.id = student_duty_schedules.classroom_id
          and ay.is_active = true
      )
    )
  )
  with check (
    (select public.is_admin_or_super())
    or (
      (select public.is_my_homeroom(classroom_id))
      and exists (
        select 1
        from public.classrooms c
        join public.academic_years ay on ay.id = c.academic_year_id
        where c.id = student_duty_schedules.classroom_id
          and ay.is_active = true
      )
    )
  );

drop policy if exists "Student duty schedules write delete" on public.student_duty_schedules;
create policy "Student duty schedules write delete"
  on public.student_duty_schedules
  for delete
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (
      (select public.is_my_homeroom(classroom_id))
      and exists (
        select 1
        from public.classrooms c
        join public.academic_years ay on ay.id = c.academic_year_id
        where c.id = student_duty_schedules.classroom_id
          and ay.is_active = true
      )
    )
  );

-- ==============================================================================
-- ROLLBACK (jalankan manual bila diperlukan)
-- drop table if exists public.student_duty_schedules;
-- drop function if exists public.enforce_student_duty_schedules_integrity();
-- drop table if exists public.teacher_duty_schedules;
-- drop function if exists public.enforce_teacher_duty_schedules_integrity();
-- ==============================================================================
