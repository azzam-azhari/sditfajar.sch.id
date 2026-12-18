-- ==============================================================================
-- 043 - KOREKSI ABSEN GURU (Pengajuan & Persetujuan Kepala Sekolah)
-- Guru mengajukan koreksi absen untuk kehadiran terlambat (hari kerja, tanpa izin).
-- Pemegang jabatan aktif 'kepala_sekolah' (atau admin/super admin) menerima/menolak.
-- Saat disetujui, trigger otomatis memperbarui teacher_attendances (check_in &
-- upsert check_out bila diisi) melalui jalur internal pg_trigger_depth() > 1.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- Butuh: 003 (teacher_attendances), 005 (helper role), 014 (teacher_leave_requests),
--        019 (enforce_teacher_attendance_integrity versi terakhir).
-- ==============================================================================

-- 1. Tabel pengajuan koreksi absen guru
create table if not exists public.teacher_attendance_corrections (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  attendance_date date not null,
  original_check_in time,
  original_check_out time,
  requested_check_in time not null,
  requested_check_out time,
  reason text not null check (char_length(btrim(reason)) between 5 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_correction_times check (requested_check_out is null or requested_check_out > requested_check_in)
);

create unique index if not exists uq_teacher_attendance_correction_pending
  on public.teacher_attendance_corrections (teacher_id, attendance_date)
  where status = 'pending';

create index if not exists idx_teacher_attendance_corrections_teacher_date
  on public.teacher_attendance_corrections (teacher_id, attendance_date desc);

create index if not exists idx_teacher_attendance_corrections_status_created
  on public.teacher_attendance_corrections (status, created_at desc);

create index if not exists idx_teacher_attendance_corrections_reviewed_by
  on public.teacher_attendance_corrections (reviewed_by);

drop trigger if exists set_teacher_attendance_corrections_updated_at on public.teacher_attendance_corrections;
create trigger set_teacher_attendance_corrections_updated_at
  before update on public.teacher_attendance_corrections
  for each row execute function public.handle_updated_at();

-- 2. Integritas pengajuan & persetujuan koreksi absen
create or replace function public.enforce_teacher_attendance_correction_integrity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_is_admin boolean := public.is_admin_or_super();
  v_is_principal boolean := public.has_teacher_position('kepala_sekolah');
  v_teacher_id uuid := public.current_teacher_id();
  v_ci_recorded_at timestamptz;
  v_ci_status attendance_status;
  v_co_recorded_at timestamptz;
begin
  if tg_op = 'INSERT' then
    if not v_is_admin then
      if v_teacher_id is null then
        raise exception 'Hanya guru aktif yang dapat mengajukan koreksi absen.' using errcode = 'P0001';
      end if;
      new.teacher_id := v_teacher_id;
    end if;

    if extract(isodow from new.attendance_date) not between 1 and 5 then
      raise exception 'Koreksi absen hanya berlaku pada hari kerja (Senin–Jumat).' using errcode = 'P0001';
    end if;

    select ta.recorded_at, ta.status
      into v_ci_recorded_at, v_ci_status
    from public.teacher_attendances ta
    where ta.teacher_id = new.teacher_id
      and ta.attendance_date = new.attendance_date
      and ta.session = 'check_in'
    limit 1;

    if not found or v_ci_status <> 'late' then
      raise exception 'Koreksi hanya dapat diajukan untuk kehadiran terlambat.' using errcode = 'P0001';
    end if;

    if exists (
      select 1 from public.teacher_leave_requests lr
      where lr.teacher_id = new.teacher_id
        and lr.status in ('pending', 'approved', 'rejected')
        and lr.start_date <= new.attendance_date
        and lr.end_date >= new.attendance_date
    ) then
      raise exception 'Tanggal ini sudah memiliki pengajuan perizinan.' using errcode = 'P0001';
    end if;

    select ta.recorded_at
      into v_co_recorded_at
    from public.teacher_attendances ta
    where ta.teacher_id = new.teacher_id
      and ta.attendance_date = new.attendance_date
      and ta.session = 'check_out'
    limit 1;

    new.original_check_in := (v_ci_recorded_at at time zone 'Asia/Jakarta')::time;
    new.original_check_out := case
      when v_co_recorded_at is not null then (v_co_recorded_at at time zone 'Asia/Jakarta')::time
      else null
    end;
    new.reason := btrim(new.reason);
    new.status := 'pending';
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.review_note := null;
    return new;
  end if;

  -- UPDATE: izinkan FK ON DELETE SET NULL saat profil peninjau dihapus.
  if old.reviewed_by is not null
     and new.reviewed_by is null
     and (to_jsonb(new) - 'reviewed_by' - 'updated_at') = (to_jsonb(old) - 'reviewed_by' - 'updated_at') then
    return new;
  end if;

  -- Data pengajuan tidak boleh diubah.
  if new.teacher_id is distinct from old.teacher_id
     or new.attendance_date is distinct from old.attendance_date
     or new.original_check_in is distinct from old.original_check_in
     or new.original_check_out is distinct from old.original_check_out
     or new.requested_check_in is distinct from old.requested_check_in
     or new.requested_check_out is distinct from old.requested_check_out
     or new.reason is distinct from old.reason
     or new.created_at is distinct from old.created_at then
    raise exception 'Data pengajuan koreksi absen tidak dapat diubah.' using errcode = 'P0001';
  end if;

  if old.status <> 'pending' then
    raise exception 'Pengajuan koreksi ini sudah diproses.' using errcode = 'P0001';
  end if;

  if new.status not in ('approved', 'rejected') then
    raise exception 'Status pengajuan koreksi tidak valid.' using errcode = 'P0001';
  end if;

  if not (v_is_principal or v_is_admin) then
    raise exception 'Hanya Kepala Sekolah yang dapat memproses pengajuan koreksi absen.' using errcode = 'P0001';
  end if;

  new.reviewed_by := auth.uid();
  new.reviewed_at := now();
  new.review_note := nullif(btrim(new.review_note), '');
  return new;
end;
$$;

drop trigger if exists enforce_teacher_attendance_correction_integrity on public.teacher_attendance_corrections;
create trigger enforce_teacher_attendance_correction_integrity
  before insert or update on public.teacher_attendance_corrections
  for each row execute function public.enforce_teacher_attendance_correction_integrity();

-- 3. Terapkan koreksi ke teacher_attendances saat disetujui
create or replace function public.apply_teacher_attendance_correction()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_ci_ts timestamptz;
  v_co_ts timestamptz;
  v_new_status attendance_status;
begin
  if old.status = 'pending' and new.status = 'approved' then
    perform set_config('app.attendance_correction', 'true', true);

    v_ci_ts := (new.attendance_date + new.requested_check_in) at time zone 'Asia/Jakarta';
    v_new_status := case
      when extract(isodow from new.attendance_date) in (6, 7) or new.requested_check_in <= time '07:00' then 'present'::attendance_status
      else 'late'::attendance_status
    end;

    update public.teacher_attendances
      set recorded_at = v_ci_ts,
          status = v_new_status
    where teacher_id = new.teacher_id
      and attendance_date = new.attendance_date
      and session = 'check_in';

    if new.requested_check_out is not null then
      v_co_ts := (new.attendance_date + new.requested_check_out) at time zone 'Asia/Jakarta';
      insert into public.teacher_attendances (
        teacher_id,
        attendance_date,
        session,
        recorded_at,
        status,
        recorded_by
      ) values (
        new.teacher_id,
        new.attendance_date,
        'check_out',
        v_co_ts,
        'present',
        new.reviewed_by
      )
      on conflict (teacher_id, attendance_date, session) do update
        set recorded_at = excluded.recorded_at;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists apply_teacher_attendance_correction on public.teacher_attendance_corrections;
create trigger apply_teacher_attendance_correction
  after update on public.teacher_attendance_corrections
  for each row execute function public.apply_teacher_attendance_correction();

-- 4. Pembaruan enforce_teacher_attendance_integrity (dari migrasi 019):
--    izinkan jalur internal dari trigger apply_teacher_attendance_correction().
create or replace function public.enforce_teacher_attendance_integrity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_local timestamp := now() at time zone 'Asia/Jakarta';
  v_dow int := extract(isodow from (now() at time zone 'Asia/Jakarta'));
  v_weekend boolean := v_dow in (6, 7);
  v_note text;
begin
  -- Jalur internal dari trigger persetujuan koreksi absen Kepala Sekolah.
  if pg_trigger_depth() > 1 and current_setting('app.attendance_correction', true) = 'true' then
    return new;
  end if;

  -- Profil pencatat dihapus: FK ON DELETE SET NULL hanya mengosongkan recorded_by.
  if tg_op = 'UPDATE'
     and old.recorded_by is not null and new.recorded_by is null
     and (to_jsonb(new) - 'recorded_by' - 'updated_at') = (to_jsonb(old) - 'recorded_by' - 'updated_at') then
    return new;
  end if;

  if tg_op = 'UPDATE' and not public.is_admin_or_super() then
    raise exception 'Catatan presensi guru tidak dapat diubah.';
  end if;
  if tg_op = 'UPDATE' then
    return new; -- koreksi oleh admin
  end if;

  new.notes := nullif(btrim(new.notes), '');

  if v_weekend then
    select sps.teacher_weekend_attendance_note into v_note
    from public.school_period_settings sps
    join public.academic_years ay on ay.id = sps.academic_year_id
    where ay.is_active = true and sps.teacher_weekend_attendance_enabled = true
    limit 1;
    if not found then
      raise exception 'Presensi guru akhir pekan belum dibuka oleh kepala sekolah.';
    end if;
    new.notes := nullif(concat_ws(' — ', v_note, new.notes), '');
  end if;

  if new.session = 'check_in' then
    if v_weekend then
      new.status := 'present';
    else
      if v_local::time < time '06:30' then
        raise exception 'Check-in dibuka mulai pukul 06.30 WIB.';
      end if;
      new.status := case when v_local::time <= time '07:00' then 'present' else 'late' end;
    end if;
  else
    if not exists (
      select 1 from public.teacher_attendances ta
      where ta.teacher_id = new.teacher_id and ta.attendance_date = v_local::date and ta.session = 'check_in'
    ) then raise exception 'Lakukan check-in terlebih dahulu sebelum check-out.'; end if;
    new.status := 'present';
  end if;

  new.attendance_date := v_local::date;
  new.recorded_at := now();
  return new;
end;
$$;

revoke all on function public.enforce_teacher_attendance_correction_integrity() from public, anon, authenticated;
revoke all on function public.apply_teacher_attendance_correction() from public, anon, authenticated;
revoke all on function public.enforce_teacher_attendance_integrity() from public, anon, authenticated;

-- 5. RLS (policy terpisah per operasi)
alter table public.teacher_attendance_corrections enable row level security;

drop policy if exists "Teacher attendance corrections read" on public.teacher_attendance_corrections;
create policy "Teacher attendance corrections read"
  on public.teacher_attendance_corrections for select to authenticated
  using (
    teacher_id = public.current_teacher_id()
    or public.has_teacher_position('kepala_sekolah')
    or public.is_admin_or_super()
  );

drop policy if exists "Teacher attendance corrections insert" on public.teacher_attendance_corrections;
create policy "Teacher attendance corrections insert"
  on public.teacher_attendance_corrections for insert to authenticated
  with check (
    public.is_admin_or_super()
    or (public.is_teacher() and teacher_id = public.current_teacher_id())
  );

drop policy if exists "Teacher attendance corrections update" on public.teacher_attendance_corrections;
create policy "Teacher attendance corrections update"
  on public.teacher_attendance_corrections for update to authenticated
  using (
    public.has_teacher_position('kepala_sekolah')
    or public.is_admin_or_super()
  )
  with check (
    public.has_teacher_position('kepala_sekolah')
    or public.is_admin_or_super()
  );

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu)
-- ------------------------------------------------------------------------------
--   drop trigger if exists apply_teacher_attendance_correction on public.teacher_attendance_corrections;
--   drop trigger if exists enforce_teacher_attendance_correction_integrity on public.teacher_attendance_corrections;
--   drop table if exists public.teacher_attendance_corrections;
--   drop function if exists public.apply_teacher_attendance_correction();
--   drop function if exists public.enforce_teacher_attendance_correction_integrity();
--   -- Lalu jalankan ulang enforce_teacher_attendance_integrity() dari 019_attendance_allow_fk_set_null.sql
-- ==============================================================================
