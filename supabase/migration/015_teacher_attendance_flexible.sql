-- 015: Presensi guru lebih fleksibel
-- - Check-out tidak lagi dibatasi mulai 14.30 WIB (semua hari), tetap wajib check-in dulu.
-- - Sabtu/Ahad (bila dibuka kepala sekolah): check-in tanpa batas jam dan selalu 'present'.
-- - Keterangan dari guru (opsional, dikirim aplikasi lewat kolom notes) digabung dengan
--   keterangan kegiatan akhir pekan: "<kegiatan> — <keterangan guru>".
-- Aman dijalankan ulang. Rollback: jalankan ulang fungsi di 013_weekend_attendance_note.sql.

create or replace function public.enforce_teacher_attendance_integrity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_local timestamp := now() at time zone 'Asia/Jakarta';
  v_dow int := extract(isodow from (now() at time zone 'Asia/Jakarta'));
  v_weekend boolean := v_dow in (6, 7);
  v_note text;
begin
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

revoke all on function public.enforce_teacher_attendance_integrity() from public, anon, authenticated;
