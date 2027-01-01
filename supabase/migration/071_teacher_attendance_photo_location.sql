-- ==============================================================================
-- 071 - ABSENSI GURU DENGAN FOTO SELFIE, LOKASI 1 TITIK & RETENSI 2 BULAN
-- Menambahkan konfigurasi 1 lokasi absensi guru di public.school_settings
-- (singleton), kolom bukti foto & GPS di public.teacher_attendances, jalur
-- aman pembersihan foto otomatis (> 60 hari) di trigger integritas, bucket
-- storage privat 'teacher-attendance-photos', serta pembaruan RLS read untuk
-- admin, super_admin, laporan.lihat_semua, dan presensi.kelola.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- ==============================================================================

-- 1. Pengaturan 1 lokasi absensi sekolah di public.school_settings (singleton)
alter table public.school_settings
  add column if not exists attendance_location_name text check (
    attendance_location_name is null
    or char_length(btrim(attendance_location_name)) between 2 and 120
  ),
  add column if not exists attendance_latitude double precision check (
    attendance_latitude is null
    or (attendance_latitude between -90 and 90)
  ),
  add column if not exists attendance_longitude double precision check (
    attendance_longitude is null
    or (attendance_longitude between -180 and 180)
  ),
  add column if not exists attendance_radius_meters integer not null default 100 check (
    attendance_radius_meters between 15 and 2000
  ),
  add column if not exists attendance_photo_retention_days integer not null default 60 check (
    attendance_photo_retention_days between 30 and 365
  );

-- 2. Kolom foto & lokasi pada public.teacher_attendances
alter table public.teacher_attendances
  add column if not exists photo_path text check (
    photo_path is null or (
      photo_path not like '%..%'
      and photo_path not like '%//%'
      and char_length(photo_path) <= 300
    )
  ),
  add column if not exists photo_purged_at timestamptz,
  add column if not exists latitude double precision check (
    latitude is null or (latitude between -90 and 90)
  ),
  add column if not exists longitude double precision check (
    longitude is null or (longitude between -180 and 180)
  ),
  add column if not exists location_accuracy_m real check (
    location_accuracy_m is null or location_accuracy_m >= 0
  ),
  add column if not exists distance_meters integer check (
    distance_meters is null or distance_meters >= 0
  ),
  add column if not exists location_name text check (
    location_name is null or char_length(btrim(location_name)) <= 120
  );

create index if not exists idx_teacher_attendances_photo_cleanup
  on public.teacher_attendances (recorded_at)
  where photo_path is not null;

-- 3. Perbarui trigger integritas teacher_attendances
create or replace function public.enforce_teacher_attendance_integrity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_local timestamp := now() at time zone 'Asia/Jakarta';
  v_dow int := extract(isodow from (now() at time zone 'Asia/Jakarta'));
begin
  -- Jalur internal dari trigger persetujuan koreksi absen Kepala Sekolah.
  if pg_trigger_depth() > 1 and current_setting('app.attendance_correction', true) = 'true' then
    return new;
  end if;

  -- Jalur pembersihan otomatis foto kedaluwarsa (> 2 bulan): hanya mengosongkan
  -- photo_path & mengisi photo_purged_at, sementara data jam/status tetap terkunci.
  if tg_op = 'UPDATE'
     and old.photo_path is not null
     and new.photo_path is null
     and (to_jsonb(new) - 'photo_path' - 'photo_purged_at' - 'updated_at')
       = (to_jsonb(old) - 'photo_path' - 'photo_purged_at' - 'updated_at') then
    if new.photo_purged_at is null then
      new.photo_purged_at := now();
    end if;
    return new;
  end if;

  -- Profil pencatat dihapus: FK ON DELETE SET NULL hanya mengosongkan recorded_by.
  if tg_op = 'UPDATE'
     and old.recorded_by is not null and new.recorded_by is null
     and (to_jsonb(new) - 'recorded_by' - 'updated_at')
       = (to_jsonb(old) - 'recorded_by' - 'updated_at') then
    return new;
  end if;

  if tg_op = 'UPDATE' and not public.is_admin_or_super() then
    raise exception 'Catatan presensi guru tidak dapat diubah.';
  end if;
  if tg_op = 'UPDATE' then
    return new; -- koreksi oleh admin
  end if;

  new.notes := nullif(btrim(new.notes), '');
  new.photo_path := nullif(btrim(new.photo_path), '');
  new.location_name := nullif(btrim(new.location_name), '');

  if new.photo_path is not null then
    if left(new.photo_path, length(new.teacher_id::text) + 1) <> new.teacher_id::text || '/'
       or length(new.photo_path) <= length(new.teacher_id::text) + 1
       or new.photo_path like '%..%'
       or new.photo_path like '%//%' then
      raise exception 'Path foto presensi tidak valid.' using errcode = 'P0001';
    end if;
  end if;

  if v_dow in (6, 7) then
    raise exception 'Presensi guru hanya dapat dicatat pada hari kerja (Senin–Jumat).';
  end if;

  if new.session = 'check_in' then
    if v_local::time < time '06:30' then
      raise exception 'Check-in dibuka mulai pukul 06.30 WIB.';
    end if;
    new.status := case when v_local::time <= time '07:00' then 'present' else 'late' end;
  else
    if not exists (
      select 1 from public.teacher_attendances ta
      where ta.teacher_id = new.teacher_id
        and ta.attendance_date = v_local::date
        and ta.session = 'check_in'
    ) then
      raise exception 'Lakukan check-in terlebih dahulu sebelum check-out.';
    end if;
    new.status := 'present';
  end if;

  new.attendance_date := v_local::date;
  new.recorded_at := now();
  return new;
end;
$$;

revoke all on function public.enforce_teacher_attendance_integrity() from public, anon, authenticated;

-- 4. Perbarui RLS teacher_attendances (gunakan initplan (select ...) & presensi.kelola)
drop policy if exists "Teacher attendances read" on public.teacher_attendances;
create policy "Teacher attendances read"
  on public.teacher_attendances for select
  to authenticated
  using (
    (select public.is_admin_or_super())
    or (select public.has_permission('laporan.lihat_semua'))
    or (select public.has_permission('presensi.kelola'))
    or exists (
      select 1 from public.teachers t
      where t.id = teacher_attendances.teacher_id
        and t.profile_id = (select auth.uid())
    )
  );

drop policy if exists "Teacher attendances update" on public.teacher_attendances;
create policy "Teacher attendances update"
  on public.teacher_attendances for update
  to authenticated
  using ((select public.is_admin_or_super()))
  with check ((select public.is_admin_or_super()));

drop policy if exists "Teacher attendances write" on public.teacher_attendances;
create policy "Teacher attendances write"
  on public.teacher_attendances for insert
  to authenticated
  with check (
    (select public.is_admin_or_super())
    or exists (
      select 1 from public.teachers t
      where t.id = teacher_attendances.teacher_id
        and t.profile_id = (select auth.uid())
    )
  );

-- 5. Bucket storage privat khusus foto selfie absen guru (maks. 3 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'teacher-attendance-photos',
  'teacher-attendance-photos',
  false,
  3145728,
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 3145728,
      allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png'];

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu)
-- ------------------------------------------------------------------------------
--   drop index if exists idx_teacher_attendances_photo_cleanup;
--   alter table public.teacher_attendances
--     drop column if exists photo_path,
--     drop column if exists photo_purged_at,
--     drop column if exists latitude,
--     drop column if exists longitude,
--     drop column if exists location_accuracy_m,
--     drop column if exists distance_meters,
--     drop column if exists location_name;
--   alter table public.school_settings
--     drop column if exists attendance_location_name,
--     drop column if exists attendance_latitude,
--     drop column if exists attendance_longitude,
--     drop column if exists attendance_radius_meters,
--     drop column if exists attendance_photo_retention_days;
--   -- Kosongkan objek di bucket 'teacher-attendance-photos' lalu hapus bucket bila perlu.
-- ==============================================================================
