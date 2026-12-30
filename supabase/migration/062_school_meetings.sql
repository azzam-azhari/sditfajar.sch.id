-- ==============================================================================
-- 062 - MANAJEMEN RAPAT (JADWAL, NOTULEN, PRESENSI, FOLLOW UP)
-- Menambahkan permission jabatan `rapat.kelola` (default Kepala Sekolah & Wakasek)
-- serta 4 tabel saling berelasi: school_meetings, meeting_minutes,
-- meeting_attendances, dan meeting_follow_ups.
-- Keamanan: RLS aktif, akses anon/murid/wali ditolak penuh, trigger SECURITY INVOKER,
-- tanpa fungsi SECURITY DEFINER baru.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- ==============================================================================

-- 1. Katalog Permission `rapat.kelola` & grant default ke Kepala Sekolah + Wakasek
insert into public.permissions (code, name, description, sort_order)
values (
  'rapat.kelola',
  'Kelola Manajemen Rapat',
  'Menambah, mengubah, dan menghapus jadwal rapat, notulen, presensi, dan follow up rapat sekolah.',
  13
)
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    sort_order = excluded.sort_order;

insert into public.position_permissions (position_id, permission_code)
select p.id, 'rapat.kelola'
from public.positions p
where p.code in ('kepala_sekolah', 'wakil_kepala')
on conflict do nothing;

-- 2. Tabel public.school_meetings (Jadwal Rapat)
create table if not exists public.school_meetings (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid references public.academic_years(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 3 and 200),
  category text not null default 'rapat_guru' check (
    category in (
      'rapat_guru',
      'rapat_pimpinan',
      'rapat_kurikulum',
      'rapat_komite',
      'rapat_yayasan',
      'lainnya'
    )
  ),
  visibility text not null default 'all_teachers' check (
    visibility in ('all_teachers', 'management_only')
  ),
  meeting_date date not null,
  start_time time not null,
  end_time time not null,
  facility_id uuid references public.school_facilities(id) on delete set null,
  location text check (location is null or char_length(btrim(location)) <= 150),
  leader_teacher_id uuid references public.teachers(id) on delete set null,
  leader_name text check (leader_name is null or char_length(btrim(leader_name)) <= 120),
  agenda text check (agenda is null or char_length(btrim(agenda)) <= 2000),
  status text not null default 'scheduled' check (
    status in ('scheduled', 'ongoing', 'completed', 'cancelled')
  ),
  notes text check (notes is null or char_length(btrim(notes)) <= 1000),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint school_meetings_time_check check (end_time > start_time)
);

create index if not exists idx_school_meetings_date
  on public.school_meetings (meeting_date desc, start_time desc);
create index if not exists idx_school_meetings_academic_year_id
  on public.school_meetings (academic_year_id);
create index if not exists idx_school_meetings_facility_id
  on public.school_meetings (facility_id);
create index if not exists idx_school_meetings_leader_teacher_id
  on public.school_meetings (leader_teacher_id);
create index if not exists idx_school_meetings_created_by
  on public.school_meetings (created_by);
create index if not exists idx_school_meetings_updated_by
  on public.school_meetings (updated_by);

drop trigger if exists set_school_meetings_updated_at on public.school_meetings;
create trigger set_school_meetings_updated_at
  before update on public.school_meetings
  for each row execute function public.handle_updated_at();

create or replace function public.enforce_school_meetings_integrity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_facility_name text;
begin
  -- Izinkan FK ON DELETE SET NULL saat baris referensi dihapus.
  if tg_op = 'UPDATE'
     and (
       (old.academic_year_id is not null and new.academic_year_id is null)
       or (old.facility_id is not null and new.facility_id is null)
       or (old.leader_teacher_id is not null and new.leader_teacher_id is null)
       or (old.created_by is not null and new.created_by is null)
       or (old.updated_by is not null and new.updated_by is null)
     )
     and (to_jsonb(new) - 'academic_year_id' - 'facility_id' - 'leader_teacher_id' - 'created_by' - 'updated_by' - 'updated_at')
       = (to_jsonb(old) - 'academic_year_id' - 'facility_id' - 'leader_teacher_id' - 'created_by' - 'updated_by' - 'updated_at') then
    return new;
  end if;

  new.title := btrim(new.title);
  new.location := nullif(btrim(new.location), '');
  new.leader_name := nullif(btrim(new.leader_name), '');
  new.agenda := nullif(btrim(new.agenda), '');
  new.notes := nullif(btrim(new.notes), '');

  -- Sinkronkan nama fasilitas bila pemanggil dapat membaca school_facilities (Admin/Super Admin).
  -- Untuk Kepala Sekolah/Wakasek (rapat.kelola), Server Action sudah menyelesaikan location via admin client.
  if new.facility_id is not null then
    select f.name into v_facility_name
    from public.school_facilities f
    where f.id = new.facility_id;
    if found then
      new.location := v_facility_name;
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

revoke all on function public.enforce_school_meetings_integrity() from public, anon, authenticated;

drop trigger if exists enforce_school_meetings_integrity_trigger on public.school_meetings;
create trigger enforce_school_meetings_integrity_trigger
  before insert or update on public.school_meetings
  for each row execute function public.enforce_school_meetings_integrity();

create or replace function public.sync_facility_name_to_meetings()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.name is distinct from old.name then
    update public.school_meetings
    set location = new.name
    where facility_id = new.id;
  end if;
  return new;
end;
$$;

revoke all on function public.sync_facility_name_to_meetings() from public, anon, authenticated;

drop trigger if exists sync_facility_name_to_meetings_trigger on public.school_facilities;
create trigger sync_facility_name_to_meetings_trigger
  after update of name on public.school_facilities
  for each row execute function public.sync_facility_name_to_meetings();

alter table public.school_meetings enable row level security;
revoke all on public.school_meetings from public, anon;
grant select, insert, update, delete on public.school_meetings to authenticated;

drop policy if exists "School meetings read" on public.school_meetings;
create policy "School meetings read"
  on public.school_meetings
  for select
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
    or (select public.has_permission('laporan.lihat_semua'))
    or (
      (select public.is_teacher())
      and (
        visibility = 'all_teachers'
        or leader_teacher_id = (select public.current_teacher_id())
      )
    )
  );

drop policy if exists "School meetings manage insert" on public.school_meetings;
create policy "School meetings manage insert"
  on public.school_meetings
  for insert
  to authenticated
  with check (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
  );

drop policy if exists "School meetings manage update" on public.school_meetings;
create policy "School meetings manage update"
  on public.school_meetings
  for update
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
  )
  with check (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
  );

drop policy if exists "School meetings manage delete" on public.school_meetings;
create policy "School meetings manage delete"
  on public.school_meetings
  for delete
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
  );

-- 3. Tabel public.meeting_minutes (Notulen Rapat — 1 notulen resmi per rapat)
create table if not exists public.meeting_minutes (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null unique references public.school_meetings(id) on delete cascade,
  note_taker_teacher_id uuid references public.teachers(id) on delete set null,
  note_taker_name text not null check (char_length(btrim(note_taker_name)) between 2 and 120),
  discussion text not null check (char_length(btrim(discussion)) between 3 and 15000),
  decisions text not null check (char_length(btrim(decisions)) between 3 and 10000),
  attachment_url text check (
    attachment_url is null
    or (char_length(btrim(attachment_url)) <= 500 and btrim(attachment_url) ~* '^https?://')
  ),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_meeting_minutes_note_taker_teacher_id
  on public.meeting_minutes (note_taker_teacher_id);
create index if not exists idx_meeting_minutes_created_by
  on public.meeting_minutes (created_by);
create index if not exists idx_meeting_minutes_updated_by
  on public.meeting_minutes (updated_by);

drop trigger if exists set_meeting_minutes_updated_at on public.meeting_minutes;
create trigger set_meeting_minutes_updated_at
  before update on public.meeting_minutes
  for each row execute function public.handle_updated_at();

create or replace function public.enforce_meeting_minutes_integrity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and (
       (old.note_taker_teacher_id is not null and new.note_taker_teacher_id is null)
       or (old.created_by is not null and new.created_by is null)
       or (old.updated_by is not null and new.updated_by is null)
     )
     and (to_jsonb(new) - 'note_taker_teacher_id' - 'created_by' - 'updated_by' - 'updated_at')
       = (to_jsonb(old) - 'note_taker_teacher_id' - 'created_by' - 'updated_by' - 'updated_at') then
    return new;
  end if;

  new.note_taker_name := btrim(new.note_taker_name);
  new.discussion := btrim(new.discussion);
  new.decisions := btrim(new.decisions);
  new.attachment_url := nullif(btrim(new.attachment_url), '');

  -- Notulis yang bukan pengelola rapat hanya boleh memperbarui isi notulen (pembahasan/keputusan/lampiran).
  if tg_op = 'UPDATE'
     and not public.is_admin_or_super()
     and not public.has_permission('rapat.kelola') then
    if new.meeting_id <> old.meeting_id
       or new.note_taker_teacher_id is distinct from old.note_taker_teacher_id
       or new.note_taker_name <> old.note_taker_name then
      raise exception 'Notulis hanya dapat memperbarui pembahasan, keputusan, dan tautan lampiran.' using errcode = '42501';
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

revoke all on function public.enforce_meeting_minutes_integrity() from public, anon, authenticated;

drop trigger if exists enforce_meeting_minutes_integrity_trigger on public.meeting_minutes;
create trigger enforce_meeting_minutes_integrity_trigger
  before insert or update on public.meeting_minutes
  for each row execute function public.enforce_meeting_minutes_integrity();

alter table public.meeting_minutes enable row level security;
revoke all on public.meeting_minutes from public, anon;
grant select, insert, update, delete on public.meeting_minutes to authenticated;

drop policy if exists "Meeting minutes read" on public.meeting_minutes;
create policy "Meeting minutes read"
  on public.meeting_minutes
  for select
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
    or (select public.has_permission('laporan.lihat_semua'))
    or note_taker_teacher_id = (select public.current_teacher_id())
    or (
      (select public.is_teacher())
      and exists (
        select 1 from public.school_meetings m
        where m.id = meeting_minutes.meeting_id
          and (m.visibility = 'all_teachers' or m.leader_teacher_id = (select public.current_teacher_id()))
      )
    )
  );

drop policy if exists "Meeting minutes manage insert" on public.meeting_minutes;
create policy "Meeting minutes manage insert"
  on public.meeting_minutes
  for insert
  to authenticated
  with check (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
  );

drop policy if exists "Meeting minutes manage or notetaker update" on public.meeting_minutes;
create policy "Meeting minutes manage or notetaker update"
  on public.meeting_minutes
  for update
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
    or (
      note_taker_teacher_id is not null
      and note_taker_teacher_id = (select public.current_teacher_id())
    )
  )
  with check (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
    or (
      note_taker_teacher_id is not null
      and note_taker_teacher_id = (select public.current_teacher_id())
    )
  );

drop policy if exists "Meeting minutes manage delete" on public.meeting_minutes;
create policy "Meeting minutes manage delete"
  on public.meeting_minutes
  for delete
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
  );

-- 4. Tabel public.meeting_attendances (Presensi Rapat)
create table if not exists public.meeting_attendances (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.school_meetings(id) on delete cascade,
  teacher_id uuid references public.teachers(id) on delete set null,
  participant_name text not null check (char_length(btrim(participant_name)) between 2 and 120),
  position_label text check (position_label is null or char_length(btrim(position_label)) <= 120),
  status text not null default 'present' check (
    status in ('present', 'late', 'excused', 'sick', 'absent')
  ),
  attended_at time,
  notes text check (notes is null or char_length(btrim(notes)) <= 300),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists uq_meeting_attendances_meeting_teacher
  on public.meeting_attendances (meeting_id, teacher_id)
  where teacher_id is not null;
create index if not exists idx_meeting_attendances_meeting_status
  on public.meeting_attendances (meeting_id, status);
create index if not exists idx_meeting_attendances_teacher_id
  on public.meeting_attendances (teacher_id);
create index if not exists idx_meeting_attendances_created_by
  on public.meeting_attendances (created_by);
create index if not exists idx_meeting_attendances_updated_by
  on public.meeting_attendances (updated_by);

drop trigger if exists set_meeting_attendances_updated_at on public.meeting_attendances;
create trigger set_meeting_attendances_updated_at
  before update on public.meeting_attendances
  for each row execute function public.handle_updated_at();

create or replace function public.enforce_meeting_attendances_integrity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and (
       (old.teacher_id is not null and new.teacher_id is null)
       or (old.created_by is not null and new.created_by is null)
       or (old.updated_by is not null and new.updated_by is null)
     )
     and (to_jsonb(new) - 'teacher_id' - 'created_by' - 'updated_by' - 'updated_at')
       = (to_jsonb(old) - 'teacher_id' - 'created_by' - 'updated_by' - 'updated_at') then
    return new;
  end if;

  new.participant_name := btrim(new.participant_name);
  new.position_label := nullif(btrim(new.position_label), '');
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

revoke all on function public.enforce_meeting_attendances_integrity() from public, anon, authenticated;

drop trigger if exists enforce_meeting_attendances_integrity_trigger on public.meeting_attendances;
create trigger enforce_meeting_attendances_integrity_trigger
  before insert or update on public.meeting_attendances
  for each row execute function public.enforce_meeting_attendances_integrity();

alter table public.meeting_attendances enable row level security;
revoke all on public.meeting_attendances from public, anon;
grant select, insert, update, delete on public.meeting_attendances to authenticated;

drop policy if exists "Meeting attendances read" on public.meeting_attendances;
create policy "Meeting attendances read"
  on public.meeting_attendances
  for select
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
    or (select public.has_permission('laporan.lihat_semua'))
    or teacher_id = (select public.current_teacher_id())
    or (
      (select public.is_teacher())
      and exists (
        select 1 from public.school_meetings m
        where m.id = meeting_attendances.meeting_id
          and (m.visibility = 'all_teachers' or m.leader_teacher_id = (select public.current_teacher_id()))
      )
    )
  );

drop policy if exists "Meeting attendances manage insert" on public.meeting_attendances;
create policy "Meeting attendances manage insert"
  on public.meeting_attendances
  for insert
  to authenticated
  with check (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
  );

drop policy if exists "Meeting attendances manage update" on public.meeting_attendances;
create policy "Meeting attendances manage update"
  on public.meeting_attendances
  for update
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
  )
  with check (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
  );

drop policy if exists "Meeting attendances manage delete" on public.meeting_attendances;
create policy "Meeting attendances manage delete"
  on public.meeting_attendances
  for delete
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
  );

-- 5. Tabel public.meeting_follow_ups (Follow Up / Tindak Lanjut Rapat)
create table if not exists public.meeting_follow_ups (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.school_meetings(id) on delete cascade,
  task text not null check (char_length(btrim(task)) between 3 and 2000),
  assignee_teacher_id uuid references public.teachers(id) on delete set null,
  assignee_name text not null check (char_length(btrim(assignee_name)) between 2 and 120),
  due_date date,
  status text not null default 'pending' check (
    status in ('pending', 'in_progress', 'completed', 'cancelled')
  ),
  completed_date date,
  notes text check (notes is null or char_length(btrim(notes)) <= 1000),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_meeting_follow_ups_meeting_status
  on public.meeting_follow_ups (meeting_id, status);
create index if not exists idx_meeting_follow_ups_assignee_teacher_id
  on public.meeting_follow_ups (assignee_teacher_id);
create index if not exists idx_meeting_follow_ups_due_date
  on public.meeting_follow_ups (due_date);
create index if not exists idx_meeting_follow_ups_created_by
  on public.meeting_follow_ups (created_by);
create index if not exists idx_meeting_follow_ups_updated_by
  on public.meeting_follow_ups (updated_by);

drop trigger if exists set_meeting_follow_ups_updated_at on public.meeting_follow_ups;
create trigger set_meeting_follow_ups_updated_at
  before update on public.meeting_follow_ups
  for each row execute function public.handle_updated_at();

create or replace function public.enforce_meeting_follow_ups_integrity()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and (
       (old.assignee_teacher_id is not null and new.assignee_teacher_id is null)
       or (old.created_by is not null and new.created_by is null)
       or (old.updated_by is not null and new.updated_by is null)
     )
     and (to_jsonb(new) - 'assignee_teacher_id' - 'created_by' - 'updated_by' - 'updated_at')
       = (to_jsonb(old) - 'assignee_teacher_id' - 'created_by' - 'updated_by' - 'updated_at') then
    return new;
  end if;

  new.task := btrim(new.task);
  new.assignee_name := btrim(new.assignee_name);
  new.notes := nullif(btrim(new.notes), '');

  -- Penanggung jawab guru (non-pengelola) hanya boleh memperbarui status, tanggal selesai, dan keterangan.
  if tg_op = 'UPDATE'
     and not public.is_admin_or_super()
     and not public.has_permission('rapat.kelola') then
    if new.meeting_id <> old.meeting_id
       or new.task <> old.task
       or new.assignee_teacher_id is distinct from old.assignee_teacher_id
       or new.assignee_name <> old.assignee_name
       or new.due_date is distinct from old.due_date then
      raise exception 'Penanggung jawab hanya dapat memperbarui status, tanggal selesai, dan keterangan tugas.' using errcode = '42501';
    end if;
    if new.status = 'cancelled' then
      raise exception 'Pembatalan tugas hanya dapat dilakukan oleh pengelola rapat.' using errcode = '42501';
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

revoke all on function public.enforce_meeting_follow_ups_integrity() from public, anon, authenticated;

drop trigger if exists enforce_meeting_follow_ups_integrity_trigger on public.meeting_follow_ups;
create trigger enforce_meeting_follow_ups_integrity_trigger
  before insert or update on public.meeting_follow_ups
  for each row execute function public.enforce_meeting_follow_ups_integrity();

alter table public.meeting_follow_ups enable row level security;
revoke all on public.meeting_follow_ups from public, anon;
grant select, insert, update, delete on public.meeting_follow_ups to authenticated;

drop policy if exists "Meeting follow ups read" on public.meeting_follow_ups;
create policy "Meeting follow ups read"
  on public.meeting_follow_ups
  for select
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
    or (select public.has_permission('laporan.lihat_semua'))
    or assignee_teacher_id = (select public.current_teacher_id())
    or (
      (select public.is_teacher())
      and exists (
        select 1 from public.school_meetings m
        where m.id = meeting_follow_ups.meeting_id
          and (m.visibility = 'all_teachers' or m.leader_teacher_id = (select public.current_teacher_id()))
      )
    )
  );

drop policy if exists "Meeting follow ups manage insert" on public.meeting_follow_ups;
create policy "Meeting follow ups manage insert"
  on public.meeting_follow_ups
  for insert
  to authenticated
  with check (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
  );

drop policy if exists "Meeting follow ups manage or assignee update" on public.meeting_follow_ups;
create policy "Meeting follow ups manage or assignee update"
  on public.meeting_follow_ups
  for update
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
    or (
      assignee_teacher_id is not null
      and assignee_teacher_id = (select public.current_teacher_id())
    )
  )
  with check (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
    or (
      assignee_teacher_id is not null
      and assignee_teacher_id = (select public.current_teacher_id())
    )
  );

drop policy if exists "Meeting follow ups manage delete" on public.meeting_follow_ups;
create policy "Meeting follow ups manage delete"
  on public.meeting_follow_ups
  for delete
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('rapat.kelola'))
  );

-- ==============================================================================
-- ROLLBACK (jalankan manual bila diperlukan)
-- drop table if exists public.meeting_follow_ups;
-- drop function if exists public.enforce_meeting_follow_ups_integrity();
-- drop table if exists public.meeting_attendances;
-- drop function if exists public.enforce_meeting_attendances_integrity();
-- drop table if exists public.meeting_minutes;
-- drop function if exists public.enforce_meeting_minutes_integrity();
-- drop trigger if exists sync_facility_name_to_meetings_trigger on public.school_facilities;
-- drop function if exists public.sync_facility_name_to_meetings();
-- drop table if exists public.school_meetings;
-- drop function if exists public.enforce_school_meetings_integrity();
-- delete from public.position_permissions where permission_code = 'rapat.kelola';
-- delete from public.permissions where code = 'rapat.kelola';
-- ==============================================================================
