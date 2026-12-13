-- ==============================================================================
-- 035 - TABUNGAN MURID
-- Setoran maksimal 1x per hari per murid; penarikan boleh berkali-kali selama saldo
-- cukup. Saldo dihitung per murid per tahun ajaran (lewat rombel pencatat).
-- Hak tulis HANYA guru berjabatan Wali Kelas untuk rombelnya (tahun ajaran aktif).
-- Admin, super admin, dan pemegang 'laporan.lihat_semua' (kepala sekolah) hanya membaca.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- Butuh: 012 (has_permission), 018 (sinkron wali kelas).
-- ==============================================================================

create table if not exists public.student_savings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  classroom_id uuid not null references public.classrooms(id) on delete restrict,
  type text not null check (type in ('deposit', 'withdrawal')),
  amount integer not null check (amount between 1 and 10000000),
  saving_date date not null default ((now() at time zone 'Asia/Jakarta')::date),
  notes text check (char_length(notes) <= 200),
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 1x setoran per murid per hari
create unique index if not exists uq_student_savings_deposit_per_day
  on public.student_savings (student_id, saving_date) where type = 'deposit';
create index if not exists idx_student_savings_classroom_date
  on public.student_savings (classroom_id, saving_date desc);
create index if not exists idx_student_savings_student_date
  on public.student_savings (student_id, saving_date desc);

drop trigger if exists set_student_savings_updated_at on public.student_savings;
create trigger set_student_savings_updated_at
  before update on public.student_savings
  for each row execute function public.handle_updated_at();

-- Hak kelola: wali kelas rombel ini (kolom homeroom + jabatan wali_kelas aktif untuk
-- rombel ini) pada tahun ajaran aktif.
create or replace function public.can_manage_savings(p_classroom_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.classrooms c
    join public.academic_years ay on ay.id = c.academic_year_id and ay.is_active
    join public.teacher_positions tp on tp.teacher_id = c.homeroom_teacher_id
      and tp.classroom_id = c.id and tp.is_active
    join public.positions p on p.id = tp.position_id and p.code = 'wali_kelas' and p.is_active
    where c.id = p_classroom_id
      and c.homeroom_teacher_id = public.current_teacher_id()
  );
$$;

revoke all on function public.can_manage_savings(uuid) from public, anon;
grant execute on function public.can_manage_savings(uuid) to authenticated;

-- Integritas baris: pencatat dari sesi, murid anggota aktif rombel, tanggal valid.
create or replace function public.enforce_student_saving_integrity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  ay_start date;
  ay_end date;
begin
  if tg_op = 'UPDATE' and (new.student_id <> old.student_id or new.classroom_id <> old.classroom_id) then
    raise exception 'Murid dan rombel pada catatan tabungan tidak dapat diubah.';
  end if;

  if tg_op = 'INSERT' then
    new.recorded_by := auth.uid();
    if not exists (
      select 1 from public.class_students cs
      where cs.classroom_id = new.classroom_id and cs.student_id = new.student_id
        and cs.status = 'active' and cs.left_at is null
    ) then
      raise exception 'Murid bukan anggota aktif rombel ini.';
    end if;
  end if;

  if new.saving_date > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal tabungan tidak boleh di masa depan.';
  end if;

  select ay.start_date, ay.end_date into ay_start, ay_end
  from public.classrooms c join public.academic_years ay on ay.id = c.academic_year_id
  where c.id = new.classroom_id;
  if new.saving_date < ay_start or new.saving_date > ay_end then
    raise exception 'Tanggal tabungan di luar tahun ajaran rombel ini.';
  end if;
  return new;
end;
$$;

-- Saldo murid pada satu tahun ajaran tidak boleh negatif (dicek setelah perubahan,
-- dengan kunci per murid agar dua penarikan bersamaan tidak lolos bersama).
create or replace function public.enforce_student_saving_balance()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  r record;
  bal bigint;
begin
  for r in
    select distinct s.student_id, c.academic_year_id
    from (
      select old.student_id, old.classroom_id where tg_op in ('UPDATE', 'DELETE')
      union
      select new.student_id, new.classroom_id where tg_op in ('INSERT', 'UPDATE')
    ) s join public.classrooms c on c.id = s.classroom_id
  loop
    perform pg_advisory_xact_lock(hashtext('student_savings:' || r.student_id::text));
    select coalesce(sum(case when t.type = 'deposit' then t.amount else -t.amount end), 0)
      into bal
      from public.student_savings t
      join public.classrooms c on c.id = t.classroom_id
      where t.student_id = r.student_id and c.academic_year_id = r.academic_year_id;
    if bal < 0 then
      raise exception 'Saldo tabungan murid tidak mencukupi.';
    end if;
  end loop;
  return null;
end;
$$;

revoke all on function public.enforce_student_saving_integrity() from public, anon, authenticated;
revoke all on function public.enforce_student_saving_balance() from public, anon, authenticated;

drop trigger if exists trg_student_savings_integrity on public.student_savings;
create trigger trg_student_savings_integrity
  before insert or update on public.student_savings
  for each row execute function public.enforce_student_saving_integrity();

drop trigger if exists trg_student_savings_balance on public.student_savings;
create trigger trg_student_savings_balance
  after insert or update or delete on public.student_savings
  for each row execute function public.enforce_student_saving_balance();

alter table public.student_savings enable row level security;

drop policy if exists "Student savings read" on public.student_savings;
create policy "Student savings read"
  on public.student_savings for select
  to authenticated
  using (
    public.is_admin_or_super()
    or public.has_permission('laporan.lihat_semua')
    or (select public.is_my_homeroom(classroom_id))
  );

drop policy if exists "Student savings insert" on public.student_savings;
create policy "Student savings insert"
  on public.student_savings for insert
  to authenticated
  with check ((select public.can_manage_savings(classroom_id)));

drop policy if exists "Student savings update" on public.student_savings;
create policy "Student savings update"
  on public.student_savings for update
  to authenticated
  using ((select public.can_manage_savings(classroom_id)))
  with check ((select public.can_manage_savings(classroom_id)));

drop policy if exists "Student savings delete" on public.student_savings;
create policy "Student savings delete"
  on public.student_savings for delete
  to authenticated
  using ((select public.can_manage_savings(classroom_id)));

-- Rekap per murid untuk satu rombel (agregasi di DB; RLS pemanggil tetap berlaku).
create or replace function public.student_savings_recap(p_classroom_id uuid)
returns table (
  student_id uuid,
  deposit_total bigint,
  withdrawal_total bigint,
  deposit_days integer,
  last_date date
)
language sql stable security invoker set search_path = public
as $$
  select s.student_id,
         coalesce(sum(s.amount) filter (where s.type = 'deposit'), 0)::bigint,
         coalesce(sum(s.amount) filter (where s.type = 'withdrawal'), 0)::bigint,
         (count(*) filter (where s.type = 'deposit'))::integer,
         max(s.saving_date)
  from public.student_savings s
  where s.classroom_id = p_classroom_id
  group by s.student_id;
$$;

revoke all on function public.student_savings_recap(uuid) from public, anon;
grant execute on function public.student_savings_recap(uuid) to authenticated;

-- ==============================================================================
-- ROLLBACK (menghapus semua catatan tabungan)
-- ------------------------------------------------------------------------------
--   drop function if exists public.student_savings_recap(uuid);
--   drop table if exists public.student_savings;
--   drop function if exists public.enforce_student_saving_balance();
--   drop function if exists public.enforce_student_saving_integrity();
--   drop function if exists public.can_manage_savings(uuid);
-- ==============================================================================
