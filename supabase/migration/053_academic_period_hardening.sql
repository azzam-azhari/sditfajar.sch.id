-- ==============================================================================
-- 053 - HARDENING TAHUN AJARAN, SEMESTER & PEMBATASAN HAK AKTIVASI
-- 1. Deduplikasi & index unik parsial: 1 tahun ajaran aktif, 1 semester aktif per tahun ajaran.
-- 2. Trigger enforce_academic_period_activation():
--    - Validasi end_date > start_date pada academic_years.
--    - Hanya role admin & super_admin yang boleh mengaktifkan/mengubah is_active
--      pada academic_years maupun semesters.
-- 3. Trigger ensure_school_period_settings() + backfill baris school_period_settings
--    untuk setiap academic_years agar Presensi Akhir Pekan tidak error di tahun ajaran baru.
-- 4. RPC atomik activate_academic_year() & activate_semester() (khusus admin & super_admin).
-- 5. Filter academic_year_id aktif pada has_permission(), has_teacher_position()
--    (baris dengan academic_year_id NULL tetap berlaku lintas tahun), dan can_record_tahfidz().
-- 6. Perbarui invoice_recap() dengan parameter p_academic_year_id uuid default null.
-- 7. Perbarui deskripsi permission periode.kelola.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- Butuh: 002, 005, 012, 022, 028, 044.
-- ==============================================================================

-- 1. Deduplikasi & index unik parsial status aktif -------------------------------
with ranked_years as (
  select
    id,
    row_number() over (order by start_date desc, updated_at desc, created_at desc) as rn
  from public.academic_years
  where is_active = true
)
update public.academic_years ay
set is_active = false
from ranked_years ry
where ay.id = ry.id and ry.rn > 1;

create unique index if not exists uq_academic_years_single_active
  on public.academic_years (is_active)
  where is_active = true;

with ranked_semesters as (
  select
    id,
    row_number() over (partition by academic_year_id order by start_date asc, updated_at desc, created_at desc) as rn
  from public.semesters
  where is_active = true
)
update public.semesters s
set is_active = false
from ranked_semesters rs
where s.id = rs.id and rs.rn > 1;

create unique index if not exists uq_semesters_single_active_per_year
  on public.semesters (academic_year_id)
  where is_active = true;

-- 2. Trigger validasi tanggal & pembatasan aktivasi khusus admin/super_admin -----
create or replace function public.enforce_academic_period_activation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_table_name = 'academic_years' and new.end_date <= new.start_date then
    raise exception 'Tanggal selesai harus lebih besar dari tanggal mulai.'
      using errcode = 'P0001';
  end if;

  if auth.uid() is not null and not public.is_admin_or_super() then
    if tg_op = 'INSERT' and new.is_active = true then
      raise exception 'Hanya Admin dan Super Admin yang dapat mengaktifkan tahun ajaran atau semester.'
        using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and new.is_active is distinct from old.is_active then
      raise exception 'Hanya Admin dan Super Admin yang dapat mengubah status aktif tahun ajaran atau semester.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_academic_period_activation() from public, anon, authenticated;

drop trigger if exists enforce_academic_year_activation on public.academic_years;
create trigger enforce_academic_year_activation
  before insert or update on public.academic_years
  for each row execute function public.enforce_academic_period_activation();

drop trigger if exists enforce_semester_activation on public.semesters;
create trigger enforce_semester_activation
  before insert or update on public.semesters
  for each row execute function public.enforce_academic_period_activation();

-- 3. Auto-seed school_period_settings + backfill ---------------------------------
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
      active_year,
      teacher_weekend_attendance_enabled
    ) values (
      new.id,
      null,
      extract(month from new.start_date)::int,
      extract(year from new.start_date)::int,
      false
    );
  end if;
  return new;
end;
$$;

revoke all on function public.ensure_school_period_settings() from public, anon, authenticated;

drop trigger if exists ensure_school_period_settings on public.academic_years;
create trigger ensure_school_period_settings
  after insert on public.academic_years
  for each row execute function public.ensure_school_period_settings();

insert into public.school_period_settings (
  academic_year_id,
  semester_id,
  active_month,
  active_year,
  teacher_weekend_attendance_enabled
)
select
  ay.id,
  (
    select s.id from public.semesters s
    where s.academic_year_id = ay.id and s.is_active = true
    limit 1
  ),
  extract(month from ay.start_date)::int,
  extract(year from ay.start_date)::int,
  false
from public.academic_years ay
where not exists (
  select 1 from public.school_period_settings sps
  where sps.academic_year_id = ay.id
);

-- 4. RPC atomik aktivasi (khusus admin & super_admin) ----------------------------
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
      active_year,
      teacher_weekend_attendance_enabled
    ) values (
      v_year.id,
      null,
      extract(month from v_year.start_date)::int,
      extract(year from v_year.start_date)::int,
      false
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

create or replace function public.activate_semester(p_semester_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sem public.semesters%rowtype;
  v_year_active boolean;
begin
  if not public.is_admin_or_super() then
    raise exception 'Hanya Admin dan Super Admin yang dapat mengubah semester aktif.'
      using errcode = '42501';
  end if;

  select * into v_sem from public.semesters where id = p_semester_id;
  if not found then
    raise exception 'Semester tidak ditemukan.' using errcode = 'P0002';
  end if;

  select ay.is_active into v_year_active
  from public.academic_years ay
  where ay.id = v_sem.academic_year_id;

  if not coalesce(v_year_active, false) then
    raise exception 'Aktifkan tahun ajaran induk terlebih dahulu sebelum mengaktifkan semester ini.'
      using errcode = 'P0001';
  end if;

  update public.semesters
  set is_active = false
  where academic_year_id = v_sem.academic_year_id
    and id <> p_semester_id
    and is_active = true;

  update public.semesters
  set is_active = true
  where id = p_semester_id;

  update public.school_period_settings
  set semester_id = p_semester_id
  where academic_year_id = v_sem.academic_year_id;

  return jsonb_build_object(
    'id', v_sem.id,
    'name', v_sem.name,
    'academic_year_id', v_sem.academic_year_id
  );
end;
$$;

revoke all on function public.activate_academic_year(uuid) from public, anon;
revoke all on function public.activate_semester(uuid) from public, anon;
grant execute on function public.activate_academic_year(uuid) to authenticated;
grant execute on function public.activate_semester(uuid) to authenticated;

-- 5. Filter tahun ajaran aktif pada jabatan guru & hak akses tahfidz -------------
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
    join public.teacher_positions tp on tp.teacher_id = t.id
    join public.positions p on p.id = tp.position_id
    where t.profile_id = auth.uid()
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

create or replace function public.has_permission(perm text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin_or_super() or exists (
    select 1
    from public.profiles pr
    join public.teachers t on t.profile_id = pr.id
    join public.teacher_positions tp on tp.teacher_id = t.id and tp.is_active = true
    join public.positions p on p.id = tp.position_id and p.is_active = true
    join public.position_permissions pp on pp.position_id = p.id
    where pr.id = auth.uid()
      and pr.role = 'guru'
      and pr.is_active = true
      and pp.permission_code = perm
      and (
        tp.academic_year_id is null
        or exists (
          select 1 from public.academic_years ay
          where ay.id = tp.academic_year_id and ay.is_active = true
        )
      )
  );
$$;

create or replace function public.can_record_tahfidz(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_permission('tahfidz.koordinator')
    or exists (
      select 1 from public.class_students cs
      join public.classrooms c on c.id = cs.classroom_id
      join public.academic_years ay on ay.id = c.academic_year_id and ay.is_active = true
      where cs.student_id = p_student_id and cs.status = 'active' and cs.left_at is null
        and c.homeroom_teacher_id = public.current_teacher_id()
    )
    or exists (
      select 1 from public.class_students cs
      join public.teaching_assignments ta on ta.classroom_id = cs.classroom_id
      join public.semesters sem on sem.id = ta.semester_id and sem.is_active = true
      join public.academic_years ay on ay.id = sem.academic_year_id and ay.is_active = true
      join public.subjects sub on sub.id = ta.subject_id
      where cs.student_id = p_student_id and cs.status = 'active' and cs.left_at is null
        and ta.teacher_id = public.current_teacher_id()
        and (upper(sub.code) in ('TFZ', 'TAHFIDZ') or sub.name ilike '%tahfidz%')
    )
    or exists (
      select 1 from public.tahsin_students ts
      where ts.student_id = p_student_id and ts.is_active
        and ts.teacher_id = public.current_teacher_id()
        and public.has_permission('tahsin.pengajar')
    );
$$;

revoke all on function public.has_permission(text) from public, anon;
revoke all on function public.can_record_tahfidz(uuid) from public, anon;
grant execute on function public.has_permission(text) to authenticated;
grant execute on function public.can_record_tahfidz(uuid) to authenticated;

-- 6. invoice_recap(): tambah filter p_academic_year_id ---------------------------
drop function if exists public.invoice_recap(text, text, text, uuid, text, date, date, date, integer, integer);

create or replace function public.invoice_recap(
  p_q text,
  p_status text,
  p_type text,
  p_class_id uuid,
  p_month text,
  p_from date,
  p_to date,
  p_today date,
  p_limit integer,
  p_offset integer,
  p_academic_year_id uuid default null
)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with base as (
    select
      i.id,
      i.invoice_number,
      i.academic_year_id,
      i.type::text as type,
      i.title,
      i.amount,
      i.due_date,
      i.status::text as status,
      i.created_at,
      i.marketplace_order_id,
      coalesce(p.name, '-') as student_name,
      coalesce(s.nis, '-') as nis,
      c.id as classroom_id,
      c.name as classroom_name
    from payment_invoices i
    left join students s on s.id = i.student_id
    left join profiles p on p.id = s.profile_id
    left join lateral (
      select cl.id, cl.name
      from class_students cs
      join classrooms cl on cl.id = cs.classroom_id
      where cs.student_id = i.student_id and cs.status = 'active' and cs.left_at is null
      order by (cl.academic_year_id = i.academic_year_id) desc, cs.created_at desc
      limit 1
    ) c on true
  ),
  f as (
    select *
    from base b
    where
      (p_academic_year_id is null or b.academic_year_id = p_academic_year_id)
      and (
        p_status = 'all'
        or (p_status = 'overdue' and b.status in ('unpaid', 'pending') and b.due_date < p_today)
        or (p_status not in ('all', 'overdue') and b.status = p_status)
      )
      and (p_type = 'all' or b.type = p_type)
      and (p_class_id is null or b.classroom_id = p_class_id)
      and (
        case
          when coalesce(p_month, '') <> '' then to_char(b.due_date, 'YYYY-MM') = p_month
          else (p_from is null or b.due_date >= p_from) and (p_to is null or b.due_date <= p_to)
        end
      )
      and (
        coalesce(p_q, '') = ''
        or strpos(lower(b.student_name), lower(p_q)) > 0
        or strpos(lower(b.nis), lower(p_q)) > 0
        or strpos(lower(coalesce(b.invoice_number, '')), lower(p_q)) > 0
        or strpos(lower(b.title), lower(p_q)) > 0
      )
  )
  select jsonb_build_object(
    'total', (select count(*) from f),
    'all', (
      select count(*) from payment_invoices pi
      where p_academic_year_id is null or pi.academic_year_id = p_academic_year_id
    ),
    'summary', (
      select jsonb_build_object(
        'total_amount', coalesce(sum(amount) filter (where status <> 'cancelled'), 0),
        'total_count', count(*) filter (where status <> 'cancelled'),
        'paid_amount', coalesce(sum(amount) filter (where status = 'paid'), 0),
        'paid_count', count(*) filter (where status = 'paid'),
        'outstanding_amount', coalesce(sum(amount) filter (where status in ('unpaid', 'pending')), 0),
        'outstanding_count', count(*) filter (where status in ('unpaid', 'pending')),
        'overdue_amount', coalesce(sum(amount) filter (where status in ('unpaid', 'pending') and due_date < p_today), 0),
        'overdue_count', count(*) filter (where status in ('unpaid', 'pending') and due_date < p_today),
        'cancelled_count', count(*) filter (where status = 'cancelled')
      )
      from f
    ),
    'rows', coalesce(
      (
        select jsonb_agg(to_jsonb(r) order by r.created_at desc, r.id)
        from (
          select * from f
          order by created_at desc, id
          limit p_limit offset greatest(coalesce(p_offset, 0), 0)
        ) r
      ),
      '[]'::jsonb
    )
  );
$$;

revoke all on function public.invoice_recap(text, text, text, uuid, text, date, date, date, integer, integer, uuid) from public, anon;
grant execute on function public.invoice_recap(text, text, text, uuid, text, date, date, date, integer, integer, uuid) to authenticated;

-- 7. Perbarui deskripsi permission periode.kelola --------------------------------
update public.permissions
set description = 'Melihat dan menyiapkan draf tahun ajaran/semester. Perubahan status aktif hanya oleh Admin dan Super Admin.'
where code = 'periode.kelola';

notify pgrst, 'reload schema';

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu)
-- ------------------------------------------------------------------------------
--   drop trigger if exists ensure_school_period_settings on public.academic_years;
--   drop trigger if exists enforce_academic_year_activation on public.academic_years;
--   drop trigger if exists enforce_semester_activation on public.semesters;
--   drop function if exists public.ensure_school_period_settings();
--   drop function if exists public.enforce_academic_period_activation();
--   drop function if exists public.activate_academic_year(uuid);
--   drop function if exists public.activate_semester(uuid);
--   drop index if exists public.uq_academic_years_single_active;
--   drop index if exists public.uq_semesters_single_active_per_year;
--   drop function if exists public.invoice_recap(text, text, text, uuid, text, date, date, date, integer, integer, uuid);
--   -- Pulihkan invoice_recap 10-arg dari 028_invoice_recap.sql
--   -- Pulihkan has_permission dari 012, has_teacher_position dari 005, can_record_tahfidz dari 022
-- ==============================================================================
