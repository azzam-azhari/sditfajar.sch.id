-- ==============================================================================
-- 019: Presensi — izinkan FK ON DELETE SET NULL saat profil pencatat dihapus
-- ------------------------------------------------------------------------------
-- student_attendances.recorded_by & teacher_attendances.recorded_by memakai
-- ON DELETE SET NULL. Menghapus user (Dashboard / service role, tanpa auth.uid())
-- memicu UPDATE recorded_by = NULL yang selama ini ditolak trigger integritas
-- ("Presensi hari sebelumnya tidak dapat diubah." / "Catatan presensi guru tidak
-- dapat diubah."). Kini UPDATE yang HANYA mengosongkan recorded_by diizinkan;
-- perubahan lain tetap ditolak seperti sebelumnya.
-- Aman dijalankan ulang. Rollback: jalankan ulang fungsi siswa di
-- 005_functions_triggers.sql dan fungsi guru di 015_teacher_attendance_flexible.sql.
-- ==============================================================================

create or replace function public.enforce_student_attendance_integrity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_local_date date := (now() at time zone 'Asia/Jakarta')::date;
  v_schedule public.schedules%rowtype;
begin
  -- Profil pencatat dihapus: FK ON DELETE SET NULL hanya mengosongkan recorded_by.
  if tg_op = 'UPDATE'
     and old.recorded_by is not null and new.recorded_by is null
     and (to_jsonb(new) - 'recorded_by' - 'updated_at') = (to_jsonb(old) - 'recorded_by' - 'updated_at') then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.attendance_date <> v_local_date and not public.is_admin_or_super() then
      raise exception 'Presensi hari sebelumnya tidak dapat diubah.';
    end if;
    new.attendance_date := old.attendance_date;
    new.student_id := old.student_id;
    new.schedule_id := old.schedule_id;
    new.classroom_id := old.classroom_id;
    return new;
  end if;

  if extract(isodow from v_local_date) not between 1 and 5 then
    raise exception 'Presensi murid hanya dapat dicatat Senin sampai Jumat.';
  end if;
  select * into v_schedule from public.schedules where id = new.schedule_id;
  if not found or v_schedule.classroom_id <> new.classroom_id then raise exception 'Jadwal tidak sesuai rombel.'; end if;
  if v_schedule.day_of_week <> extract(isodow from v_local_date) then raise exception 'Jadwal tidak berlangsung hari ini.'; end if;
  if not exists (
    select 1 from public.class_students cs where cs.classroom_id = new.classroom_id
      and cs.student_id = new.student_id and cs.status = 'active' and cs.left_at is null
  ) then raise exception 'Murid bukan anggota rombel.'; end if;
  new.attendance_date := v_local_date;
  return new;
end;
$$;

create or replace function public.enforce_teacher_attendance_integrity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_local timestamp := now() at time zone 'Asia/Jakarta';
  v_dow int := extract(isodow from (now() at time zone 'Asia/Jakarta'));
  v_weekend boolean := v_dow in (6, 7);
  v_note text;
begin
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

revoke all on function public.enforce_student_attendance_integrity() from public, anon, authenticated;
revoke all on function public.enforce_teacher_attendance_integrity() from public, anon, authenticated;
