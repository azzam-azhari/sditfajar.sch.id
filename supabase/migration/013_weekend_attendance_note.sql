-- 013: Keterangan presensi guru akhir pekan
-- Kepala sekolah mengisi keterangan kegiatan (mis. "Rapat di hari Sabtu") saat membuka
-- presensi akhir pekan. Keterangan disalin ke teacher_attendances.notes saat guru
-- check-in/check-out pada Sabtu/Ahad, sehingga riwayat tetap utuh setelah ditutup.

alter table public.school_period_settings
  add column if not exists teacher_weekend_attendance_note text
  check (char_length(teacher_weekend_attendance_note) <= 200);

create or replace function public.enforce_teacher_attendance_integrity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_local timestamp := now() at time zone 'Asia/Jakarta';
  v_dow int := extract(isodow from (now() at time zone 'Asia/Jakarta'));
  v_note text;
begin
  if tg_op = 'UPDATE' and not public.is_admin_or_super() then
    raise exception 'Catatan presensi guru tidak dapat diubah.';
  end if;
  if tg_op = 'UPDATE' then
    return new; -- koreksi oleh admin
  end if;

  if v_dow in (6, 7) then
    select sps.teacher_weekend_attendance_note into v_note
    from public.school_period_settings sps
    join public.academic_years ay on ay.id = sps.academic_year_id
    where ay.is_active = true and sps.teacher_weekend_attendance_enabled = true
    limit 1;
    if not found then
      raise exception 'Presensi guru akhir pekan belum dibuka oleh kepala sekolah.';
    end if;
    new.notes := v_note;
  end if;

  if new.session = 'check_in' then
    if v_local::time < time '06:30' then
      raise exception 'Check-in dibuka mulai pukul 06.30 WIB.';
    end if;
    new.status := case when v_local::time <= time '07:00' then 'present' else 'late' end;
  else
    if v_local::time < time '14:30' then
      raise exception 'Check-out tersedia mulai pukul 14.30 WIB.';
    end if;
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
