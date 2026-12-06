-- ==============================================================================
-- 016: Perizinan guru — cegah tanggal tumpang-tindih & batasi panjang rentang
-- ------------------------------------------------------------------------------
-- - Satu guru tidak boleh punya dua pengajuan 'pending'/'approved' yang tanggalnya
--   beririsan (dicek di trigger, dikunci per guru agar dua pengajuan bersamaan tidak lolos).
-- - Rentang satu pengajuan maksimal 90 hari (cuti melahirkan 3 bulan masih muat).
--   Constraint NOT VALID: hanya berlaku untuk baris baru/diubah, data lama tidak diperiksa.
-- Aman dijalankan ulang. Rollback: jalankan ulang fungsi di 014_teacher_leave_requests.sql
-- lalu `alter table public.teacher_leave_requests drop constraint chk_leave_max_range;`.
-- ==============================================================================

alter table public.teacher_leave_requests drop constraint if exists chk_leave_max_range;
alter table public.teacher_leave_requests
  add constraint chk_leave_max_range check (end_date - start_date < 90) not valid;

create or replace function public.enforce_teacher_leave_integrity()
returns trigger language plpgsql security definer set search_path = public as $$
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
