-- ==============================================================================
-- 022 - JABATAN PENGAJAR TAHSIN (di DB dev tercatat sebagai migrasi "021_pengajar_tahsin")
-- Pengajar Tahsin tidak terikat rombel: guru memilih sendiri murid binaannya dari
-- rombel mana pun (satu murid = satu pengajar tahsin aktif), lalu mencatat setoran
-- tahsin (jilid + halaman) dan tahfidz (surah + ayat) dengan nilai per aspek.
-- Guru hanya bisa menilai murid yang diampu (wali kelas / mapel Tahfidz) atau
-- murid binaan tahsinnya; aturan tunggalnya tetap can_record_tahfidz().
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- ==============================================================================

-- 1. Permission & jabatan (harus sama dengan src/constants/permissions.ts)
insert into public.permissions (code, name, description, sort_order) values
  ('tahsin.pengajar', 'Pengajar Tahsin', 'Memilih murid binaan tahsin lintas rombel dan mencatat setoran tahsin/tahfidz mereka.', 8)
on conflict (code) do update
  set name = excluded.name, description = excluded.description, sort_order = excluded.sort_order;

insert into public.positions (code, name, category, description) values
  ('pengajar_tahsin', 'Pengajar Tahsin', 'khas_sdit', 'Pengajar tahsin & tahfidz murid binaan lintas rombel')
on conflict (code) do nothing;

insert into public.position_permissions (position_id, permission_code)
select p.id, 'tahsin.pengajar'
from public.positions p
where p.code = 'pengajar_tahsin'
on conflict do nothing;

-- 2. Murid binaan tahsin
create table if not exists public.tahsin_students (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  is_active boolean not null default true,
  assigned_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

-- Invariant: satu murid hanya punya satu pengajar tahsin aktif.
create unique index if not exists uq_tahsin_students_active_student
  on public.tahsin_students(student_id) where is_active;
create index if not exists idx_tahsin_students_teacher
  on public.tahsin_students(teacher_id) where is_active;

-- 3. Setoran tahsin
create table if not exists public.tahsin_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  level text not null check (level in ('jilid_1', 'jilid_2', 'jilid_3', 'jilid_4', 'jilid_5', 'jilid_6', 'alquran')),
  page_start int not null check (page_start >= 1),
  page_end int not null,
  score_tajwid int check (score_tajwid between 0 and 100),
  score_makhraj int check (score_makhraj between 0 and 100),
  score_kelancaran int check (score_kelancaran between 0 and 100),
  predicate tahfidz_predicate not null default 'jayyid',
  record_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_tahsin_page_range check (page_end >= page_start)
);

create index if not exists idx_tahsin_records_student on public.tahsin_records(student_id, record_date desc);

drop trigger if exists set_tahsin_records_updated_at on public.tahsin_records;
create trigger set_tahsin_records_updated_at
  before update on public.tahsin_records
  for each row execute function public.handle_updated_at();

-- 4. Nilai per aspek pada setoran tahfidz (nullable: data lama tetap valid)
alter table public.tahfidz_records add column if not exists score_tajwid int;
alter table public.tahfidz_records add column if not exists score_makhraj int;
alter table public.tahfidz_records add column if not exists score_kelancaran int;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'chk_tahfidz_scores') then
    alter table public.tahfidz_records add constraint chk_tahfidz_scores check (
      (score_tajwid is null or score_tajwid between 0 and 100)
      and (score_makhraj is null or score_makhraj between 0 and 100)
      and (score_kelancaran is null or score_kelancaran between 0 and 100)
    );
  end if;
end;
$$;

-- 5. Aturan menilai: + murid binaan tahsin milik guru ini
create or replace function public.can_record_tahfidz(p_student_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_permission('tahfidz.koordinator')
    or exists (
      select 1 from public.class_students cs
      join public.classrooms c on c.id = cs.classroom_id
      where cs.student_id = p_student_id and cs.status = 'active' and cs.left_at is null
        and c.homeroom_teacher_id = public.current_teacher_id()
    )
    or exists (
      select 1 from public.class_students cs
      join public.teaching_assignments ta on ta.classroom_id = cs.classroom_id
      join public.subjects sub on sub.id = ta.subject_id
      where cs.student_id = p_student_id and cs.status = 'active' and cs.left_at is null
        and ta.teacher_id = public.current_teacher_id()
        and (upper(sub.code) in ('TFZ', 'TAHFIDZ') or sub.name ilike '%tahfidz%')
    )
    or exists (
      select 1 from public.tahsin_students ts
      where ts.student_id = p_student_id and ts.is_active
        and ts.teacher_id = public.current_teacher_id()
        and public.has_permission('tahsin.pengajar')
    );
$$;

revoke all on function public.can_record_tahfidz(uuid) from public, anon;
grant execute on function public.can_record_tahfidz(uuid) to authenticated;

-- 6. Ambil murid binaan (atomik). Hasil jsonb:
--    {status:'ok'} | {status:'already'} | {status:'conflict', teacher_name}
--    | {status:'inactive'} (murid tidak aktif di rombel mana pun)
create or replace function public.assign_tahsin_student(p_student_id uuid, p_replace boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_teacher_id uuid := public.current_teacher_id();
  v_current public.tahsin_students%rowtype;
  v_name text;
begin
  if v_teacher_id is null or not public.has_permission('tahsin.pengajar') then
    raise exception 'Hanya Pengajar Tahsin yang dapat memilih murid binaan.' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.class_students cs
    where cs.student_id = p_student_id and cs.status = 'active' and cs.left_at is null
  ) then
    return jsonb_build_object('status', 'inactive');
  end if;

  -- Kunci baris aktif murid ini agar dua guru tidak mengambil bersamaan.
  select * into v_current from public.tahsin_students
  where student_id = p_student_id and is_active
  for update;

  if found then
    if v_current.teacher_id = v_teacher_id then
      return jsonb_build_object('status', 'already');
    end if;
    if not p_replace then
      select pr.name into v_name
      from public.teachers t join public.profiles pr on pr.id = t.profile_id
      where t.id = v_current.teacher_id;
      return jsonb_build_object('status', 'conflict', 'teacher_name', coalesce(v_name, '-'));
    end if;
    update public.tahsin_students set is_active = false, ended_at = now() where id = v_current.id;
  end if;

  insert into public.tahsin_students (teacher_id, student_id) values (v_teacher_id, p_student_id);
  return jsonb_build_object('status', 'ok');
end;
$$;

revoke all on function public.assign_tahsin_student(uuid, boolean) from public, anon;
grant execute on function public.assign_tahsin_student(uuid, boolean) to authenticated;

-- 7. RLS
alter table public.tahsin_students enable row level security;

drop policy if exists "Tahsin students read" on public.tahsin_students;
create policy "Tahsin students read" on public.tahsin_students for select to authenticated
  using (
    teacher_id = public.current_teacher_id()
    or public.has_permission('tahsin.pengajar')
    or public.has_permission('tahfidz.koordinator')
  );

-- Insert hanya lewat assign_tahsin_student(). Guru hanya bisa melepas binaannya sendiri.
drop policy if exists "Tahsin students release own" on public.tahsin_students;
create policy "Tahsin students release own" on public.tahsin_students for update to authenticated
  using (teacher_id = public.current_teacher_id())
  with check (teacher_id = public.current_teacher_id());

drop policy if exists "Tahsin students admin write" on public.tahsin_students;
create policy "Tahsin students admin write" on public.tahsin_students for all to authenticated
  using (public.is_admin_or_super())
  with check (public.is_admin_or_super());

alter table public.tahsin_records enable row level security;

drop policy if exists "Tahsin records write" on public.tahsin_records;
create policy "Tahsin records write"
  on public.tahsin_records for all
  to authenticated
  using (public.is_admin_or_super() or (public.can_record_tahfidz(student_id) and teacher_id = auth.uid()))
  with check (public.is_admin_or_super() or (public.can_record_tahfidz(student_id) and teacher_id = auth.uid()));

drop policy if exists "Tahsin records read" on public.tahsin_records;
create policy "Tahsin records read"
  on public.tahsin_records for select
  to authenticated
  using (
    public.can_record_tahfidz(student_id)
    or teacher_id = auth.uid()
    or exists (select 1 from public.students s where s.id = tahsin_records.student_id and s.profile_id = auth.uid())
    or exists (
      select 1 from public.parent_students ps
      join public.parents p on p.id = ps.parent_id
      where ps.student_id = tahsin_records.student_id and p.profile_id = auth.uid()
    )
  );

-- Pengajar Tahsin perlu melihat semua murid untuk memilih binaan. Policy permissive
-- tambahan (OR dengan "Students read policy") agar policy lama tidak disentuh.
drop policy if exists "Students read pengajar tahsin" on public.students;
create policy "Students read pengajar tahsin" on public.students for select to authenticated
  using (public.has_permission('tahsin.pengajar'));

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu)
-- ------------------------------------------------------------------------------
--   drop policy if exists "Students read pengajar tahsin" on public.students;
--   drop function if exists public.assign_tahsin_student(uuid, boolean);
--   -- can_record_tahfidz: jalankan ulang definisinya dari 012_position_permissions.sql
--   drop table if exists public.tahsin_records;
--   drop table if exists public.tahsin_students;
--   alter table public.tahfidz_records drop constraint if exists chk_tahfidz_scores;
--   alter table public.tahfidz_records drop column if exists score_tajwid,
--     drop column if exists score_makhraj, drop column if exists score_kelancaran;
--   delete from public.position_permissions where permission_code = 'tahsin.pengajar';
--   delete from public.permissions where code = 'tahsin.pengajar';
--   delete from public.positions where code = 'pengajar_tahsin'
--     and not exists (select 1 from public.teacher_positions tp where tp.position_id = positions.id);
-- ==============================================================================
