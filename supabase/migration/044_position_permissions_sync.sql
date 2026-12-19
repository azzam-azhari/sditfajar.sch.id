-- ==============================================================================
-- 044 - SINKRONISASI PERMISSION JABATAN GURU (periode.kelola & presensi.kelola)
-- - Tambah permission 'presensi.kelola' (default: kepala_sekolah) untuk persetujuan
--   koreksi absen guru & buka/tutup presensi akhir pekan.
-- - Rapikan urutan sort_order (1..11) dan deskripsi public.permissions.
-- - Sambungkan RLS tulis academic_years & semesters ke has_permission('periode.kelola').
-- - Ubah RLS & trigger teacher_attendance_corrections dari cek hardcode kepala_sekolah
--   menjadi has_permission('presensi.kelola').
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- Butuh: 012 (permissions/has_permission), 033 (split write policies),
--        043 (teacher_attendance_corrections).
-- ==============================================================================

-- 1. Rapikan katalog public.permissions (harus sama dengan src/constants/permissions.ts)
insert into public.permissions (code, name, description, sort_order) values
  ('laporan.lihat_semua', 'Lihat Semua Laporan', 'Lihat nilai, presensi, materi, tugas, dan data murid seluruh sekolah; panel pimpinan & rekap presensi guru.', 1),
  ('periode.kelola', 'Atur & Approve Periode', 'Mengelola tahun ajaran, semester aktif, dan pengaturan periode sekolah.', 2),
  ('pengumuman.kelola', 'Kelola Pengumuman', 'Membuat dan mengubah pengumuman sekolah.', 3),
  ('keuangan.verifikasi', 'Verifikasi Keuangan', 'Menyetujui/menolak bukti bayar dan mencatat pembayaran tunai (menu Keuangan).', 4),
  ('tahfidz.koordinator', 'Koordinator Tahfidz', 'Mencatat setoran tahfidz semua murid dan melihat data murid.', 5),
  ('jabatan.kelola', 'Kelola Jabatan', 'Membuat/mengubah jabatan dan menugaskan jabatan ke guru; hak akses jabatan diatur super admin.', 6),
  ('perizinan.setujui', 'Setujui Perizinan Guru', 'Menerima atau menolak pengajuan izin, cuti, dan sakit seluruh guru.', 7),
  ('presensi.kelola', 'Kelola Presensi Guru', 'Menerima/menolak pengajuan koreksi absen guru dan membuka/menutup presensi akhir pekan.', 8),
  ('spmb.kelola', 'Kelola SPMB', 'Melihat pendaftar SPMB, membuka berkas, memverifikasi status, dan mempromosikan pendaftar menjadi murid.', 9),
  ('tahsin.pengajar', 'Pengajar Tahsin', 'Memilih murid binaan tahsin lintas rombel dan mencatat setoran tahsin/tahfidz mereka.', 10),
  ('tabungan.lihat', 'Lihat Tabungan Siswa', 'Melihat tabungan murid seluruh rombel (hanya lihat). Pencatatan hanya oleh Wali Kelas rombelnya.', 11)
on conflict (code) do update
  set name = excluded.name,
      description = excluded.description,
      sort_order = excluded.sort_order;

-- 2. Berikan presensi.kelola ke Kepala Sekolah agar perilaku sebelumnya tetap sama
insert into public.position_permissions (position_id, permission_code)
select p.id, 'presensi.kelola'
from public.positions p
where p.code = 'kepala_sekolah'
on conflict do nothing;

-- 3. Policy tulis academic_years & semesters -> has_permission('periode.kelola')
--    (has_permission otomatis mencakup admin & super_admin).
alter policy "Academic years admin write insert" on public.academic_years
  with check (public.has_permission('periode.kelola'));

alter policy "Academic years admin write update" on public.academic_years
  using (public.has_permission('periode.kelola'))
  with check (public.has_permission('periode.kelola'));

alter policy "Academic years admin write delete" on public.academic_years
  using (public.has_permission('periode.kelola'));

alter policy "Semesters admin write insert" on public.semesters
  with check (public.has_permission('periode.kelola'));

alter policy "Semesters admin write update" on public.semesters
  using (public.has_permission('periode.kelola'))
  with check (public.has_permission('periode.kelola'));

alter policy "Semesters admin write delete" on public.semesters
  using (public.has_permission('periode.kelola'));

-- 4. Policy & trigger teacher_attendance_corrections -> has_permission('presensi.kelola')
alter policy "Teacher attendance corrections read" on public.teacher_attendance_corrections
  using (
    teacher_id = public.current_teacher_id()
    or public.has_permission('presensi.kelola')
  );

alter policy "Teacher attendance corrections update" on public.teacher_attendance_corrections
  using (public.has_permission('presensi.kelola'))
  with check (public.has_permission('presensi.kelola'));

create or replace function public.enforce_teacher_attendance_correction_integrity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_is_admin boolean := public.is_admin_or_super();
  v_can_manage boolean := public.has_permission('presensi.kelola');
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

  if not v_can_manage then
    raise exception 'Anda tidak memiliki hak akses untuk memproses pengajuan koreksi absen.' using errcode = 'P0001';
  end if;

  new.reviewed_by := auth.uid();
  new.reviewed_at := now();
  new.review_note := nullif(btrim(new.review_note), '');
  return new;
end;
$$;

revoke all on function public.enforce_teacher_attendance_correction_integrity() from public, anon, authenticated;

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu)
-- ------------------------------------------------------------------------------
--   delete from public.position_permissions where permission_code = 'presensi.kelola';
--   delete from public.permissions where code = 'presensi.kelola';
--   -- Pulihkan policy academic_years & semesters dari 033_split_write_policies.sql
--   -- Pulihkan policy & trigger teacher_attendance_corrections dari 043_teacher_attendance_corrections.sql
-- ==============================================================================
