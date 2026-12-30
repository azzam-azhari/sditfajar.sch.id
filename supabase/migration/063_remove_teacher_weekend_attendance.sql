-- ==============================================================================
-- 063 - HAPUS FITUR PRESENSI AKHIR PEKAN GURU
-- 1. Trigger enforce_teacher_attendance_integrity():
--    - Menolak seluruh INSERT presensi guru pada Sabtu/Minggu (Senin–Jumat saja).
--    - Menghapus query ke school_period_settings & pengecualian jam akhir pekan.
--    - Mempertahankan jalur internal koreksi absen (pg_trigger_depth() > 1) dan
--      jalur UPDATE (ON DELETE SET NULL & is_admin_or_super()).
-- 2. Trigger apply_teacher_attendance_correction():
--    - Menghapus pengecualian akhir pekan pada penentuan status check-in.
-- 3. Trigger ensure_school_period_settings() & RPC activate_academic_year():
--    - Menghapus kolom teacher_weekend_attendance_enabled dari INSERT.
-- 4. Drop kolom teacher_weekend_attendance_enabled & teacher_weekend_attendance_note
--    pada public.school_period_settings.
-- 5. Perbarui deskripsi permission presensi.kelola di public.permissions.
--
-- Urutan deploy aman: deploy kode aplikasi terlebih dahulu (sudah tidak membaca/
-- menulis kolom akhir pekan), lalu jalankan migrasi ini di Supabase SQL Editor.
-- Riwayat lama di teacher_attendances tidak dihapus.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- ==============================================================================

-- 1. Perbarui trigger integritas presensi guru (hapus absen akhir pekan)
create or replace function public.enforce_teacher_attendance_integrity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_local timestamp := now() at time zone 'Asia/Jakarta';
  v_dow int := extract(isodow from (now() at time zone 'Asia/Jakarta'));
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
      where ta.teacher_id = new.teacher_id and ta.attendance_date = v_local::date and ta.session = 'check_in'
    ) then raise exception 'Lakukan check-in terlebih dahulu sebelum check-out.'; end if;
    new.status := 'present';
  end if;

  new.attendance_date := v_local::date;
  new.recorded_at := now();
  return new;
end;
$$;

revoke all on function public.enforce_teacher_attendance_integrity() from public, anon, authenticated;

-- 2. Perbarui trigger penerapan koreksi absen guru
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
      when new.requested_check_in <= time '07:00' then 'present'::attendance_status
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

revoke all on function public.apply_teacher_attendance_correction() from public, anon, authenticated;

-- 3. Perbarui auto-seed school_period_settings & RPC activate_academic_year
create or replace function public.ensure_school_period_settings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.school_period_settings sps
    where sps.academic_year_id = new.id
  ) then
    insert into public.school_period_settings (
      academic_year_id,
      semester_id,
      active_month,
      active_year
    ) values (
      new.id,
      null,
      extract(month from new.start_date)::int,
      extract(year from new.start_date)::int
    );
  end if;
  return new;
end;
$$;

revoke all on function public.ensure_school_period_settings() from public, anon, authenticated;

create or replace function public.activate_academic_year(p_academic_year_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year public.academic_years%rowtype;
  v_sem_id uuid;
  v_sem_name text;
begin
  if not public.is_admin_or_super() then
    raise exception 'Hanya Admin dan Super Admin yang dapat mengubah tahun ajaran aktif.'
      using errcode = '42501';
  end if;

  select * into v_year from public.academic_years where id = p_academic_year_id;
  if not found then
    raise exception 'Tahun ajaran tidak ditemukan.' using errcode = 'P0002';
  end if;

  update public.academic_years
  set is_active = false
  where id <> p_academic_year_id and is_active = true;

  update public.academic_years
  set is_active = true
  where id = p_academic_year_id;

  if not exists (
    select 1 from public.school_period_settings sps
    where sps.academic_year_id = p_academic_year_id
  ) then
    insert into public.school_period_settings (
      academic_year_id,
      semester_id,
      active_month,
      active_year
    ) values (
      v_year.id,
      null,
      extract(month from v_year.start_date)::int,
      extract(year from v_year.start_date)::int
    );
  end if;

  select s.id, s.name into v_sem_id, v_sem_name
  from public.semesters s
  where s.academic_year_id = p_academic_year_id and s.is_active = true
  limit 1;

  if v_sem_id is null then
    select s.id, s.name into v_sem_id, v_sem_name
    from public.semesters s
    where s.academic_year_id = p_academic_year_id
    order by s.start_date asc, s.created_at asc
    limit 1;

    if v_sem_id is not null then
      update public.semesters set is_active = true where id = v_sem_id;
    end if;
  end if;

  update public.school_period_settings
  set semester_id = v_sem_id
  where academic_year_id = p_academic_year_id;

  return jsonb_build_object(
    'id', v_year.id,
    'name', v_year.name,
    'active_semester_id', v_sem_id,
    'active_semester_name', v_sem_name
  );
end;
$$;

revoke all on function public.activate_academic_year(uuid) from public, anon;
grant execute on function public.activate_academic_year(uuid) to authenticated;

-- 4. Hapus kolom presensi akhir pekan pada school_period_settings
alter table public.school_period_settings
  drop column if exists teacher_weekend_attendance_enabled,
  drop column if exists teacher_weekend_attendance_note;

-- 5. Perbarui deskripsi permission presensi.kelola
update public.permissions
set description = 'Menerima/menolak pengajuan koreksi absen guru.'
where code = 'presensi.kelola';

notify pgrst, 'reload schema';

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu)
-- ------------------------------------------------------------------------------
--   alter table public.school_period_settings
--     add column if not exists teacher_weekend_attendance_enabled boolean not null default false,
--     add column if not exists teacher_weekend_attendance_note text
--       check (char_length(teacher_weekend_attendance_note) <= 200);
--   update public.permissions
--     set description = 'Menerima/menolak pengajuan koreksi absen guru dan membuka/menutup presensi akhir pekan.'
--     where code = 'presensi.kelola';
--   -- Pulihkan ensure_school_period_settings() & activate_academic_year() dari 053_academic_period_hardening.sql
--   -- Pulihkan enforce_teacher_attendance_integrity() & apply_teacher_attendance_correction() dari 043_teacher_attendance_corrections.sql
--   notify pgrst, 'reload schema';
-- ==============================================================================
