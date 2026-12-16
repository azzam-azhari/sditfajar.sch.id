-- ==============================================================================
-- 042 - SISWA BERPRESTASI & PELANGGARAN SISWA
-- Prestasi dibaca semua pengguna aktif. Pelanggaran dibaca admin, super admin, guru,
-- murid yang bersangkutan, dan walinya. Tulis: admin & super admin semua baris,
-- guru hanya baris yang ia catat sendiri.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- Butuh: 005 (helper role), 007 (storage).
-- ==============================================================================

create table if not exists public.student_achievements (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  -- Nama & rombel disalin trigger saat dicatat: murid tidak boleh membaca students/profiles murid lain.
  student_name text not null default '',
  class_name text,
  title text not null check (char_length(title) between 1 and 150),
  level text not null check (level in ('sekolah', 'kecamatan', 'kabupaten', 'provinsi', 'nasional', 'internasional')),
  placement text check (char_length(placement) <= 60),
  achieved_on date not null,
  description text check (char_length(description) <= 500),
  photo_path text,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_violations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  student_name text not null default '',
  class_name text,
  category text not null check (category in ('ringan', 'sedang', 'berat')),
  points integer not null check (points between 1 and 100),
  occurred_on date not null,
  description text not null check (char_length(description) between 1 and 500),
  action_taken text check (char_length(action_taken) <= 500),
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_student_achievements_date
  on public.student_achievements (achieved_on desc, created_at desc);
create index if not exists idx_student_achievements_student
  on public.student_achievements (student_id);
create index if not exists idx_student_achievements_recorded_by
  on public.student_achievements (recorded_by);
create index if not exists idx_student_violations_date
  on public.student_violations (occurred_on desc, created_at desc);
create index if not exists idx_student_violations_student
  on public.student_violations (student_id, occurred_on desc);
create index if not exists idx_student_violations_recorded_by
  on public.student_violations (recorded_by);

drop trigger if exists set_student_achievements_updated_at on public.student_achievements;
create trigger set_student_achievements_updated_at
  before update on public.student_achievements
  for each row execute function public.handle_updated_at();

drop trigger if exists set_student_violations_updated_at on public.student_violations;
create trigger set_student_violations_updated_at
  before update on public.student_violations
  for each row execute function public.handle_updated_at();

-- Integritas baris (kedua tabel): pencatat dari sesi, nama & rombel dari database,
-- murid tidak bisa diganti, tanggal tidak boleh di masa depan.
create or replace function public.enforce_student_record_integrity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  event_date date;
begin
  if tg_op = 'INSERT' then
    new.recorded_by := auth.uid();
    select p.name into new.student_name
    from public.students s join public.profiles p on p.id = s.profile_id
    where s.id = new.student_id and s.is_active;
    if new.student_name is null then
      raise exception 'Murid tidak ditemukan atau tidak aktif.';
    end if;
    select c.name into new.class_name
    from public.class_students cs
    join public.classrooms c on c.id = cs.classroom_id
    join public.academic_years ay on ay.id = c.academic_year_id and ay.is_active
    where cs.student_id = new.student_id and cs.status = 'active' and cs.left_at is null
    limit 1;
  else
    if new.student_id <> old.student_id then
      raise exception 'Murid pada catatan ini tidak dapat diubah.';
    end if;
    new.student_name := old.student_name;
    new.class_name := old.class_name;
    -- NULL tetap diizinkan: FK ON DELETE SET NULL saat akun pencatat dihapus.
    if new.recorded_by is not null then
      new.recorded_by := old.recorded_by;
    end if;
  end if;

  event_date := case tg_table_name
    when 'student_achievements' then (to_jsonb(new) ->> 'achieved_on')::date
    else (to_jsonb(new) ->> 'occurred_on')::date
  end;
  if event_date > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal tidak boleh di masa depan.';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_student_record_integrity() from public, anon, authenticated;

drop trigger if exists trg_student_achievements_integrity on public.student_achievements;
create trigger trg_student_achievements_integrity
  before insert or update on public.student_achievements
  for each row execute function public.enforce_student_record_integrity();

drop trigger if exists trg_student_violations_integrity on public.student_violations;
create trigger trg_student_violations_integrity
  before insert or update on public.student_violations
  for each row execute function public.enforce_student_record_integrity();

alter table public.student_achievements enable row level security;
alter table public.student_violations enable row level security;

-- Prestasi
drop policy if exists "Student achievements read" on public.student_achievements;
create policy "Student achievements read"
  on public.student_achievements for select
  to authenticated
  using ((select exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.is_active
  )));

drop policy if exists "Student achievements insert" on public.student_achievements;
create policy "Student achievements insert"
  on public.student_achievements for insert
  to authenticated
  with check ((select public.is_admin_or_super() or public.is_teacher()));

drop policy if exists "Student achievements update" on public.student_achievements;
create policy "Student achievements update"
  on public.student_achievements for update
  to authenticated
  using (
    (select public.is_admin_or_super())
    or ((select public.is_teacher()) and recorded_by = (select auth.uid()))
  )
  with check (
    (select public.is_admin_or_super())
    or ((select public.is_teacher()) and recorded_by = (select auth.uid()))
  );

drop policy if exists "Student achievements delete" on public.student_achievements;
create policy "Student achievements delete"
  on public.student_achievements for delete
  to authenticated
  using (
    (select public.is_admin_or_super())
    or ((select public.is_teacher()) and recorded_by = (select auth.uid()))
  );

-- Pelanggaran
drop policy if exists "Student violations read" on public.student_violations;
create policy "Student violations read"
  on public.student_violations for select
  to authenticated
  using (
    (select public.is_admin_or_super() or public.is_teacher())
    or student_id = (select public.get_current_student_id())
    or student_id in (
      select ps.student_id from public.parent_students ps
      where ps.parent_id = (select public.get_current_parent_id())
    )
  );

drop policy if exists "Student violations insert" on public.student_violations;
create policy "Student violations insert"
  on public.student_violations for insert
  to authenticated
  with check ((select public.is_admin_or_super() or public.is_teacher()));

drop policy if exists "Student violations update" on public.student_violations;
create policy "Student violations update"
  on public.student_violations for update
  to authenticated
  using (
    (select public.is_admin_or_super())
    or ((select public.is_teacher()) and recorded_by = (select auth.uid()))
  )
  with check (
    (select public.is_admin_or_super())
    or ((select public.is_teacher()) and recorded_by = (select auth.uid()))
  );

drop policy if exists "Student violations delete" on public.student_violations;
create policy "Student violations delete"
  on public.student_violations for delete
  to authenticated
  using (
    (select public.is_admin_or_super())
    or ((select public.is_teacher()) and recorded_by = (select auth.uid()))
  );

-- Pilihan murid untuk form pencatatan. SECURITY DEFINER karena RLS students membatasi guru
-- ke kelas yang ia ajar, sedangkan semua guru boleh mencatat untuk murid mana pun.
create or replace function public.student_record_options()
returns table (student_id uuid, nis text, name text, class_name text)
language sql stable security definer set search_path = public
as $$
  select s.id, s.nis::text, p.name::text, (
    select c.name::text
    from public.class_students cs
    join public.classrooms c on c.id = cs.classroom_id
    join public.academic_years ay on ay.id = c.academic_year_id and ay.is_active
    where cs.student_id = s.id and cs.status = 'active' and cs.left_at is null
    limit 1
  )
  from public.students s
  join public.profiles p on p.id = s.profile_id
  where s.is_active
    and (public.is_admin_or_super() or public.is_teacher())
  order by p.name;
$$;

revoke all on function public.student_record_options() from public, anon;
grant execute on function public.student_record_options() to authenticated;

-- Total poin per murid pada rentang tanggal (RLS pemanggil tetap berlaku).
create or replace function public.student_violation_recap(p_from date, p_to date)
returns table (student_id uuid, student_name text, class_name text, incidents integer, total_points integer)
language sql stable security invoker set search_path = public
as $$
  select v.student_id,
         max(v.student_name),
         (array_agg(v.class_name order by v.occurred_on desc))[1],
         count(*)::integer,
         sum(v.points)::integer
  from public.student_violations v
  where v.occurred_on between p_from and p_to
  group by v.student_id
  order by 5 desc, 2;
$$;

revoke all on function public.student_violation_recap(date, date) from public, anon;
grant execute on function public.student_violation_recap(date, date) to authenticated;

-- Bucket foto prestasi: privat, tanpa policy (unggah & signed URL lewat server, service role).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'achievement-photos',
  'achievement-photos',
  false,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ==============================================================================
-- ROLLBACK (menghapus semua catatan prestasi & pelanggaran)
-- ------------------------------------------------------------------------------
--   drop function if exists public.student_violation_recap(date, date);
--   drop function if exists public.student_record_options();
--   drop table if exists public.student_violations;
--   drop table if exists public.student_achievements;
--   drop function if exists public.enforce_student_record_integrity();
--   -- Bucket: kosongkan dulu isinya di Dashboard → Storage, lalu:
--   delete from storage.buckets where id = 'achievement-photos';
-- ==============================================================================
