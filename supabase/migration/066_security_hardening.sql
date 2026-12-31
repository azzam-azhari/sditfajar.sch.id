-- ==============================================================================
-- 066 - SECURITY HARDENING: ACTIVE-USER RLS GUARDS, STORAGE PATH LOCKS,
--       DIRECT UPLOAD POLICY REMOVAL & AUTH TRIGGER HARDENING
--
-- Catatan:
-- - Sengaja TIDAK menyempitkan policy SELECT S7 (profiles, teachers, class_students,
--   positions, position_permissions, teacher_positions) sesuai keputusan pengguna.
-- - Sengaja TIDAK memblokir self-read pada public.profiles agar proxy.ts tetap dapat
--   membaca is_active = false dan mengarahkan pengguna ke /login?error=inactive.
-- Aman dijalankan ulang (idempotent). Rollback: lihat komentar di akhir file.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. HELPER STATUS AKTIF & PEMBARUAN RLS HELPER FUNCTIONS
-- ------------------------------------------------------------------------------
create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and is_active = true
  );
$$;

revoke all on function public.is_active_user() from public, anon;
grant execute on function public.is_active_user() to authenticated;

create or replace function public.current_user_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = (select auth.uid())
    and is_active = true;
$$;

revoke all on function public.current_user_role() from public, anon;
grant execute on function public.current_user_role() to authenticated;

create or replace function public.current_teacher_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select t.id
  from public.teachers t
  join public.profiles p on p.id = t.profile_id
  where t.profile_id = (select auth.uid())
    and t.is_active = true
    and p.is_active = true
  limit 1;
$$;

revoke all on function public.current_teacher_id() from public, anon;
grant execute on function public.current_teacher_id() to authenticated;

create or replace function public.get_current_student_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select s.id
  from public.students s
  join public.profiles p on p.id = s.profile_id
  where s.profile_id = (select auth.uid())
    and s.is_active = true
    and p.is_active = true
  limit 1;
$$;

revoke all on function public.get_current_student_id() from public, anon;
grant execute on function public.get_current_student_id() to authenticated;

create or replace function public.get_current_parent_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select pa.id
  from public.parents pa
  join public.profiles p on p.id = pa.profile_id
  where pa.profile_id = (select auth.uid())
    and p.is_active = true
  limit 1;
$$;

revoke all on function public.get_current_parent_id() from public, anon;
grant execute on function public.get_current_parent_id() to authenticated;

create or replace function public.get_my_children_profile_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select s.profile_id
  from public.students s
  join public.parent_students ps on ps.student_id = s.id
  join public.parents pa on pa.id = ps.parent_id
  join public.profiles pr on pr.id = pa.profile_id
  where pa.profile_id = (select auth.uid())
    and pr.is_active = true;
$$;

revoke all on function public.get_my_children_profile_ids() from public, anon;
grant execute on function public.get_my_children_profile_ids() to authenticated;

create or replace function public.has_teacher_position(pos_code text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.teachers t
    join public.profiles pr on pr.id = t.profile_id
    join public.teacher_positions tp on tp.teacher_id = t.id
    join public.positions p on p.id = tp.position_id
    where t.profile_id = (select auth.uid())
      and t.is_active = true
      and pr.is_active = true
      and p.code = pos_code
      and tp.is_active = true
      and p.is_active = true
      and (
        tp.academic_year_id is null
        or exists (
          select 1 from public.academic_years ay
          where ay.id = tp.academic_year_id and ay.is_active = true
        )
      )
  );
$$;

revoke all on function public.has_teacher_position(text) from public, anon;
grant execute on function public.has_teacher_position(text) to authenticated;

-- ------------------------------------------------------------------------------
-- 2. PERKETAT POLICY SELECT YANG MEMBANDINGKAN auth.uid() LANGSUNG
--    (agar akun nonaktif dengan JWT lama tidak tetap bisa membaca data domain)
-- ------------------------------------------------------------------------------
drop policy if exists "Students read policy" on public.students;
create policy "Students read policy"
  on public.students
  for select
  to authenticated
  using (
    (select public.is_active_user())
    and (
      (profile_id = (select auth.uid()))
      or is_admin_or_super()
      or has_permission('laporan.lihat_semua'::text)
      or has_permission('tahfidz.koordinator'::text)
      or (id in (
        select ps.student_id
        from public.parent_students ps
        where ps.parent_id = get_current_parent_id()
      ))
      or (exists (
        select 1
        from public.class_students cs
        join public.teaching_assignments ta on ta.classroom_id = cs.classroom_id
        join public.teachers t on t.id = ta.teacher_id
        where cs.student_id = students.id
          and t.profile_id = (select auth.uid())
          and t.is_active = true
      ))
      or (exists (
        select 1
        from public.class_students cs
        join public.classrooms c on c.id = cs.classroom_id
        join public.teachers t on t.id = c.homeroom_teacher_id
        where cs.student_id = students.id
          and t.profile_id = (select auth.uid())
          and t.is_active = true
      ))
      or has_permission('tahsin.pengajar'::text)
    )
  );

drop policy if exists "Parents read policy" on public.parents;
create policy "Parents read policy"
  on public.parents
  for select
  to authenticated
  using (
    ((profile_id = (select auth.uid())) and (select public.is_active_user()))
    or is_admin_or_super()
  );

drop policy if exists "Invoices read policy" on public.payment_invoices;
create policy "Invoices read policy"
  on public.payment_invoices
  for select
  to authenticated
  using (
    (select public.is_active_user())
    and (
      is_finance_staff()
      or (exists (
        select 1 from public.students s
        where s.id = payment_invoices.student_id
          and s.profile_id = (select auth.uid())
          and s.is_active = true
      ))
      or (exists (
        select 1 from public.parents p
        where p.id = payment_invoices.parent_id
          and p.profile_id = (select auth.uid())
      ))
      or (exists (
        select 1
        from public.parent_students ps
        join public.parents p on p.id = ps.parent_id
        where ps.student_id = payment_invoices.student_id
          and p.profile_id = (select auth.uid())
      ))
    )
  );

drop policy if exists "Payment proofs read" on public.payment_proofs;
create policy "Payment proofs read"
  on public.payment_proofs
  for select
  to authenticated
  using (
    (select public.is_active_user())
    and (
      is_finance_staff()
      or (exists (
        select 1 from public.parents p
        where p.id = payment_proofs.parent_id
          and p.profile_id = (select auth.uid())
      ))
    )
  );

drop policy if exists "Receipts read policy" on public.payment_receipts;
create policy "Receipts read policy"
  on public.payment_receipts
  for select
  to authenticated
  using (
    (select public.is_active_user())
    and (
      is_finance_staff()
      or (exists (
        select 1
        from public.payment_invoices inv
        join public.parents p on p.id = inv.parent_id
        where inv.id = payment_receipts.invoice_id
          and p.profile_id = (select auth.uid())
      ))
      or (exists (
        select 1
        from public.parent_students ps
        join public.parents p on p.id = ps.parent_id
        where ps.student_id = payment_receipts.student_id
          and p.profile_id = (select auth.uid())
      ))
    )
  );

drop policy if exists "Transactions read policy" on public.payment_transactions;
create policy "Transactions read policy"
  on public.payment_transactions
  for select
  to authenticated
  using (
    (select public.is_active_user())
    and (
      is_finance_staff()
      or (exists (
        select 1
        from public.payment_invoices inv
        join public.parents p on p.id = inv.parent_id
        where inv.id = payment_transactions.invoice_id
          and p.profile_id = (select auth.uid())
      ))
      or (exists (
        select 1
        from public.payment_invoices inv
        join public.parent_students ps on ps.student_id = inv.student_id
        join public.parents p on p.id = ps.parent_id
        where inv.id = payment_transactions.invoice_id
          and p.profile_id = (select auth.uid())
      ))
    )
  );

drop policy if exists "Marketplace orders read" on public.marketplace_orders;
create policy "Marketplace orders read"
  on public.marketplace_orders
  for select
  to authenticated
  using (
    (select public.is_active_user())
    and (
      (select is_admin_or_super())
      or (select has_permission('keuangan.verifikasi'::text))
      or (select has_permission('laporan.lihat_semua'::text))
      or (exists (
        select 1 from public.parents p
        where p.id = marketplace_orders.parent_id
          and p.profile_id = (select auth.uid())
      ))
    )
  );

drop policy if exists "Marketplace order items read" on public.marketplace_order_items;
create policy "Marketplace order items read"
  on public.marketplace_order_items
  for select
  to authenticated
  using (
    (select public.is_active_user())
    and (
      (select is_admin_or_super())
      or (select has_permission('keuangan.verifikasi'::text))
      or (select has_permission('laporan.lihat_semua'::text))
      or (exists (
        select 1
        from public.marketplace_orders o
        join public.parents p on p.id = o.parent_id
        where o.id = marketplace_order_items.order_id
          and p.profile_id = (select auth.uid())
      ))
    )
  );

-- ------------------------------------------------------------------------------
-- 3. VALIDASI PREFIX PATH STORAGE DI LEVEL TRIGGER DATABASE (ANTI-IDOR)
-- ------------------------------------------------------------------------------
create or replace function public._is_safe_folder_path(p_path text, p_folder text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select p_path is not null
    and p_folder is not null
    and length(p_folder) > 0
    and left(p_path, length(p_folder) + 1) = p_folder || '/'
    and length(p_path) > length(p_folder) + 1
    and p_path not like '%..%'
    and p_path not like '%//%'
    and p_path not like E'%\\%'
    and position(chr(0) in p_path) = 0;
$$;

revoke all on function public._is_safe_folder_path(text, text) from public, anon, authenticated;

-- 3a. teacher_leave_requests.attachment_path -> <teacher_id>/
create or replace function public.enforce_teacher_leave_integrity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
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

    if new.attachment_path is not null
       and not public._is_safe_folder_path(new.attachment_path, new.teacher_id::text) then
      raise exception 'Path lampiran perizinan tidak valid.' using errcode = 'P0001';
    end if;

    -- Kunci per guru selama transaksi, lalu tolak bila beririsan dengan pengajuan aktif.
    perform pg_advisory_xact_lock(hashtextextended('teacher_leave:' || new.teacher_id::text, 0));
    if exists (
      select 1 from public.teacher_leave_requests r
      where r.teacher_id = new.teacher_id
        and r.status in ('pending', 'approved')
        and r.start_date <= new.end_date
        and r.end_date >= new.start_date
    ) then
      raise exception 'Sudah ada pengajuan perizinan pada rentang tanggal tersebut.' using errcode = 'P0001';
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

-- 3b. student_achievements.photo_path -> <id>/ (fungsi dipakai bersama student_violations)
create or replace function public.enforce_student_record_integrity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  event_date date;
  v_new_photo text;
  v_old_photo text;
begin
  if tg_op = 'INSERT' then
    new.recorded_by := auth.uid();
    select p.name into new.student_name
    from public.students s join public.profiles p on p.id = s.profile_id
    where s.id = new.student_id and s.is_active;
    if new.student_name is null then
      raise exception 'Murid tidak ditemukan atau tidak aktif.';
    end if;
    select c.name into new.class_name
    from public.class_students cs
    join public.classrooms c on c.id = cs.classroom_id
    join public.academic_years ay on ay.id = c.academic_year_id and ay.is_active
    where cs.student_id = new.student_id and cs.status = 'active' and cs.left_at is null
    limit 1;
  else
    if new.student_id <> old.student_id then
      raise exception 'Murid pada catatan ini tidak dapat diubah.';
    end if;
    new.student_name := old.student_name;
    new.class_name := old.class_name;
    -- NULL tetap diizinkan: FK ON DELETE SET NULL saat akun pencatat dihapus.
    if new.recorded_by is not null then
      new.recorded_by := old.recorded_by;
    end if;
  end if;

  if tg_table_name = 'student_achievements' then
    v_new_photo := to_jsonb(new) ->> 'photo_path';
    v_old_photo := case when tg_op = 'UPDATE' then to_jsonb(old) ->> 'photo_path' else null end;
    if v_new_photo is not null and (tg_op = 'INSERT' or v_new_photo is distinct from v_old_photo) then
      if not public._is_safe_folder_path(v_new_photo, new.id::text) then
        raise exception 'Path foto prestasi tidak valid.' using errcode = 'P0001';
      end if;
    end if;
  end if;

  event_date := case tg_table_name
    when 'student_achievements' then (to_jsonb(new) ->> 'achieved_on')::date
    else (to_jsonb(new) ->> 'occurred_on')::date
  end;
  if event_date > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal tidak boleh di masa depan.';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_student_record_integrity() from public, anon, authenticated;

-- 3c. assignment_submissions.file_path -> submissions/<assignment_id>/<student_id>/
create or replace function public.enforce_submission_integrity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_assignment public.assignments%rowtype;
  v_is_student boolean;
  v_answer_changed boolean;
  v_deadline timestamptz;
begin
  -- Guru penilai dihapus: FK ON DELETE SET NULL hanya mengosongkan graded_by.
  if tg_op = 'UPDATE'
     and old.graded_by is not null and new.graded_by is null
     and (to_jsonb(new) - 'graded_by' - 'updated_at') = (to_jsonb(old) - 'graded_by' - 'updated_at') then
    return new;
  end if;

  if new.file_path is not null
     and (tg_op = 'INSERT' or new.file_path is distinct from old.file_path) then
    if not public._is_safe_folder_path(
      new.file_path,
      'submissions/' || new.assignment_id::text || '/' || new.student_id::text
    ) then
      raise exception 'Path berkas pengumpulan tidak valid.' using errcode = 'P0001';
    end if;
  end if;

  select * into v_assignment from public.assignments where id = new.assignment_id;
  if not found then raise exception 'Tugas tidak ditemukan.'; end if;

  select exists (
    select 1 from public.students s where s.id = new.student_id and s.profile_id = (select auth.uid())
  ) into v_is_student;

  v_answer_changed := tg_op = 'INSERT' or (
    v_is_student and (
      new.answer_text is distinct from old.answer_text
      or new.file_path is distinct from old.file_path
      or new.submitted_at is distinct from old.submitted_at
    )
  );

  if v_answer_changed then
    if tg_op = 'UPDATE' and old.status = 'graded' then
      raise exception 'Tugas sudah dinilai dan tidak dapat dikumpulkan ulang.';
    end if;
    if v_assignment.status <> 'published' then
      raise exception 'Tugas tidak sedang dibuka untuk pengumpulan.';
    end if;
    if v_assignment.due_at is null then
      raise exception 'Tugas belum memiliki batas waktu yang valid.';
    end if;
    if not exists (
      select 1 from public.class_students cs
      where cs.student_id = new.student_id and cs.classroom_id = v_assignment.classroom_id
        and cs.status = 'active' and cs.left_at is null
    ) then raise exception 'Murid bukan anggota rombel tugas ini.'; end if;

    if now() > v_assignment.due_at then
      if not v_assignment.allow_late_submission then
        raise exception 'Batas waktu pengumpulan tugas telah berakhir.';
      end if;
      v_deadline := v_assignment.due_at
        + make_interval(mins => coalesce(v_assignment.late_tolerance_minutes, 0));
      if v_assignment.late_tolerance_minutes is not null and now() > v_deadline then
        raise exception 'Batas toleransi keterlambatan pengumpulan tugas telah berakhir.';
      end if;
      new.status := 'late';
    else
      new.status := 'submitted';
    end if;
    new.submitted_at := now();
    new.score := null;
    new.feedback := case when tg_op = 'INSERT' then null else old.feedback end;
  end if;

  if v_is_student and tg_op = 'UPDATE' and (
    new.score is distinct from old.score or new.feedback is distinct from old.feedback or
    new.graded_by is distinct from old.graded_by or new.graded_at is distinct from old.graded_at
  ) and not v_answer_changed then
    raise exception 'Murid tidak dapat mengubah penilaian.';
  end if;

  if new.score is not null then
    if new.score < 0 or new.score > least(100, v_assignment.max_score) then
      raise exception 'Nilai harus berada dalam rentang 0 sampai skor maksimum tugas.';
    end if;
    new.status := 'graded';
    if new.graded_at is null then new.graded_at := now(); end if;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_submission_integrity() from public, anon, authenticated;

-- 3d. news_posts.cover_path -> news/<id>/
create or replace function public.enforce_news_cover_path()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.cover_path is not null
     and (tg_op = 'INSERT' or new.cover_path is distinct from old.cover_path) then
    if not public._is_safe_folder_path(new.cover_path, 'news/' || new.id::text) then
      raise exception 'Path gambar sampul berita tidak valid.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_news_cover_path() from public, anon, authenticated;

drop trigger if exists trg_news_posts_cover_path on public.news_posts;
create trigger trg_news_posts_cover_path
  before insert or update on public.news_posts
  for each row execute function public.enforce_news_cover_path();

-- 3e. materials.file_path -> materials/<classroom_id>/
create or replace function public.enforce_material_file_path()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.file_path is not null
     and (tg_op = 'INSERT' or new.file_path is distinct from old.file_path) then
    if not public._is_safe_folder_path(new.file_path, 'materials/' || new.classroom_id::text) then
      raise exception 'Path berkas materi tidak valid.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_material_file_path() from public, anon, authenticated;

drop trigger if exists trg_materials_file_path on public.materials;
create trigger trg_materials_file_path
  before insert or update on public.materials
  for each row execute function public.enforce_material_file_path();

-- 3f. assignments.file_path -> assignments/<classroom_id>/
create or replace function public.enforce_assignment_file_path()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.file_path is not null
     and (tg_op = 'INSERT' or new.file_path is distinct from old.file_path) then
    if not public._is_safe_folder_path(new.file_path, 'assignments/' || new.classroom_id::text) then
      raise exception 'Path berkas tugas tidak valid.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_assignment_file_path() from public, anon, authenticated;

drop trigger if exists trg_assignments_file_path on public.assignments;
create trigger trg_assignments_file_path
  before insert or update on public.assignments
  for each row execute function public.enforce_assignment_file_path();

-- ------------------------------------------------------------------------------
-- 4. HAPUS BYPASS UPLOAD LANGSUNG KE BUCKET PUBLIK images
--    Seluruh unggahan melewati server (uploadStorageFile + validasi magic bytes)
-- ------------------------------------------------------------------------------
drop policy if exists "Staff upload images" on storage.objects;

-- ------------------------------------------------------------------------------
-- 5. HARDENING handle_new_auth_user(): JANGAN PERNAH BERI ROLE DEFAULT super_admin
-- ------------------------------------------------------------------------------
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Dibuat oleh aplikasi: profil diisi oleh Server Action / import_csv_batch.
  if coalesce(new.raw_user_meta_data, '{}'::jsonb) ? 'role' then
    return new;
  end if;

  insert into public.profiles (id, name, email, login_identifier, role, phone, is_active, must_change_password)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), split_part(coalesce(new.email, new.phone, 'Akun Baru'), '@', 1)),
    new.email,
    lower(coalesce(new.email, public.normalize_phone(nullif(new.phone, '')), new.id::text)),
    'murid',
    public.normalize_phone(nullif(new.phone, '')),
    false,
    true
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

-- ==============================================================================
-- ROLLBACK MANUAL (jika diperlukan)
-- - drop trigger if exists trg_news_posts_cover_path on public.news_posts;
-- - drop trigger if exists trg_materials_file_path on public.materials;
-- - drop trigger if exists trg_assignments_file_path on public.assignments;
-- - drop function if exists public.enforce_news_cover_path();
-- - drop function if exists public.enforce_material_file_path();
-- - drop function if exists public.enforce_assignment_file_path();
-- - drop function if exists public._is_safe_folder_path(text, text);
-- - drop function if exists public.is_active_user();
-- ==============================================================================
