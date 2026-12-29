-- ==============================================================================
-- 050 - HARDENING KEAMANAN & PERFORMA (Audit 2026-12-29)
-- 1. Pecah policy SELECT admission_waves menjadi anon vs authenticated dan cabut
--    EXECUTE anon pada public.is_admin_or_super().
-- 2. Perbaiki auth_rls_initplan pada policy SELECT student_achievements.
-- 3. Larang self-approval pada trigger enforce_teacher_attendance_correction_integrity().
-- 4. Validasi prefix path <invoice_id>/ dan anti traversal pada submit_payment_proof().
-- 5. Tambah index foreign key prioritas.
-- 6. Samakan batas ukuran bucket marketplace-files ke 10 MB (selaras kode & next.config.ts).
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- ==============================================================================

-- 1. admission_waves: pisahkan anon vs authenticated (tutup WARN 0028 & 0006 sekaligus)
drop policy if exists "Admission waves public read" on public.admission_waves;
drop policy if exists "Admission waves spmb read" on public.admission_waves;
drop policy if exists "Admission waves anon read" on public.admission_waves;
drop policy if exists "Admission waves authenticated read" on public.admission_waves;

create policy "Admission waves anon read"
  on public.admission_waves for select
  to anon
  using (status = 'open'::admission_wave_status and is_active = true);

create policy "Admission waves authenticated read"
  on public.admission_waves for select
  to authenticated
  using (
    (status = 'open'::admission_wave_status and is_active = true)
    or (select public.is_admin_or_super())
    or (select public.has_permission('spmb.kelola'::text))
  );

revoke all on function public.is_admin_or_super() from public, anon;
grant execute on function public.is_admin_or_super() to authenticated, service_role;

-- 2. student_achievements: bungkus auth.uid() dengan (select auth.uid()) (tutup WARN 0003)
drop policy if exists "Student achievements read" on public.student_achievements;

create policy "Student achievements read"
  on public.student_achievements for select
  to authenticated
  using (
    (select exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active
    ))
  );

-- 3. teacher_attendance_corrections: larang non-admin menyetujui/menolak pengajuan sendiri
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

  if not v_is_admin and v_teacher_id is not null and old.teacher_id = v_teacher_id then
    raise exception 'Anda tidak dapat menyetujui atau menolak pengajuan koreksi absen milik sendiri.' using errcode = 'P0001';
  end if;

  new.reviewed_by := auth.uid();
  new.reviewed_at := now();
  new.review_note := nullif(btrim(new.review_note), '');
  return new;
end;
$$;

revoke all on function public.enforce_teacher_attendance_correction_integrity() from public, anon, authenticated;

-- 4. submit_payment_proof: validasi prefix folder <invoice_id>/ & cegah path traversal di DB
create or replace function public.submit_payment_proof(
  p_invoice_id uuid,
  p_file_path text,
  p_amount numeric,
  p_transfer_date date,
  p_sender_name text,
  p_sender_bank text,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_parent_id uuid;
  v_invoice public.payment_invoices%rowtype;
  v_proof_id uuid;
begin
  if public.current_user_role() is distinct from 'wali_murid' then
    raise exception 'Hanya wali murid yang dapat mengunggah bukti pembayaran.';
  end if;
  select id into v_parent_id from public.parents where profile_id = auth.uid();
  if v_parent_id is null then raise exception 'Data wali murid tidak ditemukan.'; end if;

  select * into v_invoice from public.payment_invoices where id = p_invoice_id for update;
  if not found then raise exception 'Tagihan tidak ditemukan.'; end if;
  if not (
    v_invoice.parent_id = v_parent_id
    or exists (select 1 from public.parent_students ps where ps.parent_id = v_parent_id and ps.student_id = v_invoice.student_id)
  ) then raise exception 'Tagihan ini bukan milik anak Anda.'; end if;
  if v_invoice.status <> 'unpaid' then
    raise exception 'Tagihan tidak sedang menunggu pembayaran.';
  end if;
  if p_amount <> v_invoice.amount then
    raise exception 'Nominal transfer harus sama dengan nominal tagihan (Rp %).', to_char(v_invoice.amount, 'FM999G999G999');
  end if;
  if p_transfer_date > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal transfer tidak boleh di masa depan.';
  end if;
  if p_file_path is null
     or left(p_file_path, length(p_invoice_id::text) + 1) <> p_invoice_id::text || '/'
     or length(p_file_path) <= length(p_invoice_id::text) + 1
     or p_file_path like '%..%'
     or p_file_path like '%//%' then
    raise exception 'Path berkas bukti pembayaran tidak valid.' using errcode = 'P0001';
  end if;

  insert into public.payment_proofs (invoice_id, parent_id, file_path, amount, transfer_date, sender_name, sender_bank, notes)
  values (p_invoice_id, v_parent_id, p_file_path, p_amount, p_transfer_date, trim(p_sender_name), trim(p_sender_bank), nullif(trim(p_notes), ''))
  returning id into v_proof_id;
  update public.payment_invoices set status = 'pending' where id = p_invoice_id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'submit_payment_proof', 'payment_invoices', p_invoice_id, jsonb_build_object('proof_id', v_proof_id));
  return v_proof_id;
end;
$function$;

-- 5. Index foreign key prioritas
create index if not exists idx_assignments_subject_id on public.assignments (subject_id);
create index if not exists idx_assignments_semester_id on public.assignments (semester_id);
create index if not exists idx_grades_subject_id on public.grades (subject_id);
create index if not exists idx_grades_semester_id on public.grades (semester_id);
create index if not exists idx_materials_subject_id on public.materials (subject_id);
create index if not exists idx_materials_semester_id on public.materials (semester_id);
create index if not exists idx_schedules_subject_id on public.schedules (subject_id);
create index if not exists idx_teaching_assignments_subject_id on public.teaching_assignments (subject_id);
create index if not exists idx_teaching_assignments_semester_id on public.teaching_assignments (semester_id);
create index if not exists idx_classrooms_class_id on public.classrooms (class_id);
create index if not exists idx_teacher_positions_academic_year_id on public.teacher_positions (academic_year_id);
create index if not exists idx_student_savings_recorded_by on public.student_savings (recorded_by);

-- 6. Samakan batas ukuran bucket marketplace-files (10 MB) dengan storage.types.ts & next.config.ts
update storage.buckets
set file_size_limit = 10485760
where id = 'marketplace-files';

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu)
-- ------------------------------------------------------------------------------
--   drop policy if exists "Admission waves anon read" on public.admission_waves;
--   drop policy if exists "Admission waves authenticated read" on public.admission_waves;
--   -- Pulihkan policy admission_waves dari 033/034 & grant execute is_admin_or_super() ke anon jika diperlukan.
--   -- Pulihkan policy student_achievements dari 042.
--   -- Pulihkan enforce_teacher_attendance_correction_integrity() dari 044.
--   -- Pulihkan submit_payment_proof() dari definisi sebelum migrasi ini.
--   drop index if exists idx_assignments_subject_id, idx_assignments_semester_id,
--     idx_grades_subject_id, idx_grades_semester_id,
--     idx_materials_subject_id, idx_materials_semester_id,
--     idx_schedules_subject_id,
--     idx_teaching_assignments_subject_id, idx_teaching_assignments_semester_id,
--     idx_classrooms_class_id, idx_teacher_positions_academic_year_id,
--     idx_student_savings_recorded_by;
--   update storage.buckets set file_size_limit = 52428800 where id = 'marketplace-files';
-- ==============================================================================
