-- ==============================================================================
-- 020: Pengumpulan tugas — izinkan FK ON DELETE SET NULL saat guru penilai dihapus
-- ------------------------------------------------------------------------------
-- assignment_submissions.graded_by -> teachers memakai ON DELETE SET NULL. Saat guru
-- dihapus, tugasnya (assignments) ikut terhapus lebih dulu, lalu UPDATE graded_by = NULL
-- ditolak trigger dengan "Tugas tidak ditemukan." sehingga penghapusan user gagal.
-- Kini UPDATE yang HANYA mengosongkan graded_by langsung diizinkan; aturan lain tetap.
-- Aman dijalankan ulang. Rollback: jalankan ulang fungsi di 005_functions_triggers.sql.
-- ==============================================================================

create or replace function public.enforce_submission_integrity()
returns trigger language plpgsql security definer set search_path = public as $$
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
