-- ==============================================================================
-- 014 - PERIZINAN GURU (izin, cuti, sakit)
-- Guru mengajukan perizinan; pemegang permission 'perizinan.setujui' (default:
-- kepala sekolah; admin/super admin otomatis) menerima atau menolak.
-- Pengajuan oleh pemegang permission itu sendiri langsung berstatus 'approved'.
-- Disimpan terpisah dari teacher_attendances (trigger presensi memaksa status &
-- tanggal hari ini), lalu digabungkan saat aplikasi menghitung statistik presensi.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- ==============================================================================

-- 1. Permission baru (harus sama dengan src/constants/permissions.ts)
insert into public.permissions (code, name, description, sort_order) values
  ('perizinan.setujui', 'Setujui Perizinan Guru', 'Menerima atau menolak pengajuan izin, cuti, dan sakit seluruh guru.', 7)
on conflict (code) do update
  set name = excluded.name, description = excluded.description, sort_order = excluded.sort_order;

insert into public.position_permissions (position_id, permission_code)
select p.id, 'perizinan.setujui'
from public.positions p
where p.code = 'kepala_sekolah'
on conflict do nothing;

-- 2. Tabel pengajuan
create table if not exists public.teacher_leave_requests (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  category text not null check (category in ('cuti', 'izin', 'sakit')),
  reason text not null check (char_length(reason) between 5 and 500),
  start_date date not null,
  end_date date not null,
  time_zone text not null default 'WIB' check (time_zone in ('WIB', 'WITA', 'WIT')),
  substitute_teacher_id uuid not null references public.teachers(id) on delete restrict,
  attachment_path text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_leave_date_range check (end_date >= start_date),
  constraint chk_leave_substitute_not_self check (substitute_teacher_id <> teacher_id)
);

create index if not exists idx_teacher_leave_teacher_start on public.teacher_leave_requests(teacher_id, start_date);
create index if not exists idx_teacher_leave_status on public.teacher_leave_requests(status);

drop trigger if exists set_teacher_leave_requests_updated_at on public.teacher_leave_requests;
create trigger set_teacher_leave_requests_updated_at
  before update on public.teacher_leave_requests
  for each row execute function public.handle_updated_at();

-- 3. Integritas: pemilik & status ditentukan server, bukan client
create or replace function public.enforce_teacher_leave_integrity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_is_admin boolean := public.is_admin_or_super();
  v_can_approve boolean := public.has_permission('perizinan.setujui');
  v_teacher_id uuid := public.current_teacher_id();
begin
  if tg_op = 'INSERT' then
    if not v_is_admin then
      if v_teacher_id is null then
        raise exception 'Hanya guru aktif yang dapat mengajukan perizinan.' using errcode = 'P0001';
      end if;
      new.teacher_id := v_teacher_id;
    end if;

    if v_can_approve then
      new.status := 'approved';
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    else
      new.status := 'pending';
      new.reviewed_by := null;
      new.reviewed_at := null;
    end if;
    new.review_note := null;
    return new;
  end if;

  -- UPDATE: hanya transisi status dari 'pending'; data pengajuan tidak dapat diubah.
  if new.teacher_id is distinct from old.teacher_id
     or new.category is distinct from old.category
     or new.reason is distinct from old.reason
     or new.start_date is distinct from old.start_date
     or new.end_date is distinct from old.end_date
     or new.time_zone is distinct from old.time_zone
     or new.substitute_teacher_id is distinct from old.substitute_teacher_id
     or new.attachment_path is distinct from old.attachment_path
     or new.created_at is distinct from old.created_at then
    raise exception 'Data pengajuan perizinan tidak dapat diubah.' using errcode = 'P0001';
  end if;

  if old.status <> 'pending' then
    raise exception 'Pengajuan ini sudah diproses.' using errcode = 'P0001';
  end if;

  if new.status = 'cancelled' then
    if old.teacher_id is distinct from v_teacher_id and not v_is_admin then
      raise exception 'Hanya pemilik yang dapat membatalkan pengajuan.' using errcode = 'P0001';
    end if;
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.review_note := null;
  elsif new.status in ('approved', 'rejected') then
    if not v_can_approve then
      raise exception 'Anda tidak memiliki akses untuk memproses perizinan.' using errcode = 'P0001';
    end if;
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  else
    raise exception 'Status perizinan tidak valid.' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_teacher_leave_integrity() from public, anon, authenticated;

drop trigger if exists enforce_teacher_leave_integrity on public.teacher_leave_requests;
create trigger enforce_teacher_leave_integrity
  before insert or update on public.teacher_leave_requests
  for each row execute function public.enforce_teacher_leave_integrity();

-- 4. RLS
alter table public.teacher_leave_requests enable row level security;

drop policy if exists "Teacher leave read" on public.teacher_leave_requests;
create policy "Teacher leave read" on public.teacher_leave_requests for select to authenticated
  using (
    teacher_id = public.current_teacher_id()
    or public.has_permission('perizinan.setujui')
  );

drop policy if exists "Teacher leave insert" on public.teacher_leave_requests;
create policy "Teacher leave insert" on public.teacher_leave_requests for insert to authenticated
  with check (
    public.is_admin_or_super()
    or (public.is_teacher() and teacher_id = public.current_teacher_id())
  );

drop policy if exists "Teacher leave update" on public.teacher_leave_requests;
create policy "Teacher leave update" on public.teacher_leave_requests for update to authenticated
  using (
    teacher_id = public.current_teacher_id()
    or public.has_permission('perizinan.setujui')
  )
  with check (
    teacher_id = public.current_teacher_id()
    or public.has_permission('perizinan.setujui')
  );
-- Tidak ada policy delete: pengajuan dibatalkan, bukan dihapus.

-- 5. Bucket lampiran (privat, diakses via Signed URL dari Server Action)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'leave-files',
  'leave-files',
  false,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu)
-- ------------------------------------------------------------------------------
--   drop table if exists public.teacher_leave_requests;
--   drop function if exists public.enforce_teacher_leave_integrity();
--   delete from public.position_permissions where permission_code = 'perizinan.setujui';
--   delete from public.permissions where code = 'perizinan.setujui';
--   -- Bucket: kosongkan dulu isinya di Dashboard → Storage, lalu:
--   delete from storage.buckets where id = 'leave-files';
-- ==============================================================================
