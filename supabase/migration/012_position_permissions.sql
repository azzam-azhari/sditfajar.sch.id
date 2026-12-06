-- ==============================================================================
-- 012 - PERMISSION PER JABATAN GURU
-- Jabatan (positions) tetap dinamis; tiap jabatan diberi daftar permission dari
-- katalog tetap (public.permissions). Semua cek jabatan yang dulu di-hardcode
-- (has_teacher_position('kepala_sekolah'|'bendahara'|'koordinator_tahfidz'))
-- diganti ke public.has_permission(<kode>). Perilaku awal sama lewat seed mapping.
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- ==============================================================================

-- 1. Katalog permission (tetap; harus sama dengan src/constants/permissions.ts)
create table if not exists public.permissions (
  code text primary key,
  name text not null,
  description text,
  sort_order int not null default 0
);

insert into public.permissions (code, name, description, sort_order) values
  ('laporan.lihat_semua', 'Lihat Semua Laporan', 'Lihat nilai, presensi, materi, tugas, dan data murid seluruh sekolah; panel kepala sekolah.', 1),
  ('periode.kelola', 'Atur & Approve Periode', 'Mengatur dan menyetujui pengaturan periode sekolah.', 2),
  ('pengumuman.kelola', 'Kelola Pengumuman', 'Membuat dan mengubah pengumuman sekolah.', 3),
  ('keuangan.verifikasi', 'Verifikasi Keuangan', 'Menyetujui/menolak bukti bayar dan mencatat pembayaran tunai (menu Keuangan).', 4),
  ('tahfidz.koordinator', 'Koordinator Tahfidz', 'Mencatat setoran tahfidz semua murid dan melihat data murid.', 5),
  ('jabatan.kelola', 'Kelola Jabatan', 'Membuat/mengubah jabatan, mengatur hak akses jabatan, dan menugaskan jabatan ke guru.', 6)
on conflict (code) do update
  set name = excluded.name, description = excluded.description, sort_order = excluded.sort_order;

-- 2. Pivot jabatan <-> permission
create table if not exists public.position_permissions (
  position_id uuid not null references public.positions(id) on delete cascade,
  permission_code text not null references public.permissions(code) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (position_id, permission_code)
);

-- 3. Jabatan default (tidak menimpa data yang sudah ada)
insert into public.positions (code, name, category, description) values
  ('kepala_sekolah', 'Kepala Sekolah', 'pimpinan', 'Pimpinan sekolah'),
  ('wakil_kepala', 'Wakil Kepala Sekolah', 'pimpinan', 'Wakil pimpinan sekolah'),
  ('bendahara', 'Bendahara Sekolah', 'administrasi', 'Pengelola keuangan sekolah'),
  ('wali_kelas', 'Wali Kelas', 'akademik', 'Wali kelas rombel'),
  ('koordinator_tahfidz', 'Koordinator Tahfidz', 'khas_sdit', 'Koordinator program tahfidz'),
  ('pustakawan', 'Pustakawan', 'penunjang', 'Pengelola perpustakaan'),
  ('operator', 'Operator Sekolah', 'administrasi', 'Operator sekolah / Dapodik')
on conflict (code) do nothing;

update public.positions set name = 'Operator Sekolah'
where code = 'operator' and name = 'Operator Dapodik';

insert into public.position_permissions (position_id, permission_code)
select p.id, m.perm
from (values
  ('kepala_sekolah', 'laporan.lihat_semua'),
  ('kepala_sekolah', 'periode.kelola'),
  ('kepala_sekolah', 'pengumuman.kelola'),
  ('kepala_sekolah', 'jabatan.kelola'),
  ('wakil_kepala', 'laporan.lihat_semua'),
  ('bendahara', 'keuangan.verifikasi'),
  ('koordinator_tahfidz', 'tahfidz.koordinator'),
  ('operator', 'jabatan.kelola')
) as m(code, perm)
join public.positions p on p.code = m.code
on conflict do nothing;

-- 4. Helper permission: admin/super admin = semua; guru = gabungan permission jabatan aktif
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
  );
$$;

revoke all on function public.has_permission(text) from public, anon;
grant execute on function public.has_permission(text) to authenticated;

-- 5. Wrapper lama: signature sama, isi berbasis permission
create or replace function public.can_manage_announcements()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_permission('pengumuman.kelola');
$$;

create or replace function public.is_finance_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_permission('keuangan.verifikasi');
$$;

create or replace function public.can_record_tahfidz(p_student_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_permission('tahfidz.koordinator')
    or exists (
      select 1 from public.class_students cs
      join public.classrooms c on c.id = cs.classroom_id
      where cs.student_id = p_student_id and cs.status = 'active' and cs.left_at is null
        and c.homeroom_teacher_id = public.current_teacher_id()
    )
    or exists (
      select 1 from public.class_students cs
      join public.teaching_assignments ta on ta.classroom_id = cs.classroom_id
      join public.subjects sub on sub.id = ta.subject_id
      where cs.student_id = p_student_id and cs.status = 'active' and cs.left_at is null
        and ta.teacher_id = public.current_teacher_id()
        and (upper(sub.code) in ('TFZ', 'TAHFIDZ') or sub.name ilike '%tahfidz%')
    );
$$;

-- 6. Policy RLS yang memanggil has_teacher_position(...) langsung -> has_permission(...)
--    Diubah lewat ALTER POLICY agar isi policy lain tidak tersentuh.
do $$
declare
  r record;
  v_qual text;
  v_check text;
  v_kepsek_perm text;
  v_sql text;
begin
  for r in
    select pol.polname, c.relname,
           pg_get_expr(pol.polqual, pol.polrelid) as qual,
           pg_get_expr(pol.polwithcheck, pol.polrelid) as wcheck
    from pg_policy pol
    join pg_class c on c.oid = pol.polrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and (coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') like '%has_teacher_position%'
        or coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), '') like '%has_teacher_position%')
  loop
    v_kepsek_perm := case when r.relname = 'school_period_settings' then 'periode.kelola' else 'laporan.lihat_semua' end;
    v_qual := r.qual;
    v_check := r.wcheck;

    v_qual := regexp_replace(v_qual, 'has_teacher_position\(''kepala_sekolah''(::text)?\)', 'has_permission(''' || v_kepsek_perm || ''')', 'g');
    v_qual := regexp_replace(v_qual, 'has_teacher_position\(''koordinator_tahfidz''(::text)?\)', 'has_permission(''tahfidz.koordinator'')', 'g');
    v_qual := regexp_replace(v_qual, 'has_teacher_position\(''bendahara''(::text)?\)', 'has_permission(''keuangan.verifikasi'')', 'g');
    v_check := regexp_replace(v_check, 'has_teacher_position\(''kepala_sekolah''(::text)?\)', 'has_permission(''' || v_kepsek_perm || ''')', 'g');
    v_check := regexp_replace(v_check, 'has_teacher_position\(''koordinator_tahfidz''(::text)?\)', 'has_permission(''tahfidz.koordinator'')', 'g');
    v_check := regexp_replace(v_check, 'has_teacher_position\(''bendahara''(::text)?\)', 'has_permission(''keuangan.verifikasi'')', 'g');

    if coalesce(v_qual, '') like '%has_teacher_position%' or coalesce(v_check, '') like '%has_teacher_position%' then
      raise exception 'Policy % pada % memakai jabatan yang belum dipetakan ke permission', r.polname, r.relname;
    end if;

    v_sql := format('alter policy %I on public.%I', r.polname, r.relname);
    if v_qual is not null then v_sql := v_sql || format(' using (%s)', v_qual); end if;
    if v_check is not null then v_sql := v_sql || format(' with check (%s)', v_check); end if;
    execute v_sql;
    raise notice 'Policy % (%) -> has_permission', r.polname, r.relname;
  end loop;
end $$;

-- 7. RLS tabel jabatan: tulis = permission jabatan.kelola (admin/super admin termasuk)
alter table public.permissions enable row level security;
alter table public.position_permissions enable row level security;

drop policy if exists "Permissions read" on public.permissions;
create policy "Permissions read" on public.permissions for select to authenticated using (true);

drop policy if exists "Position permissions read" on public.position_permissions;
create policy "Position permissions read" on public.position_permissions for select to authenticated using (true);

drop policy if exists "Position permissions write" on public.position_permissions;
create policy "Position permissions write" on public.position_permissions for all to authenticated
  using (public.has_permission('jabatan.kelola')) with check (public.has_permission('jabatan.kelola'));

drop policy if exists "Positions admin write" on public.positions;
create policy "Positions admin write" on public.positions for all to authenticated
  using (public.has_permission('jabatan.kelola')) with check (public.has_permission('jabatan.kelola'));

drop policy if exists "Teacher positions admin write" on public.teacher_positions;
create policy "Teacher positions admin write" on public.teacher_positions for all to authenticated
  using (public.has_permission('jabatan.kelola')) with check (public.has_permission('jabatan.kelola'));

-- 8. Invariant: jabatan hanya untuk akun ber-role guru
create or replace function public.ensure_teacher_position_is_guru()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.teachers t
    join public.profiles p on p.id = t.profile_id
    where t.id = new.teacher_id and p.role = 'guru'
  ) then
    raise exception 'Jabatan hanya dapat diberikan kepada akun dengan role guru.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.ensure_teacher_position_is_guru() from public, anon, authenticated;

drop trigger if exists ensure_teacher_position_is_guru on public.teacher_positions;
create trigger ensure_teacher_position_is_guru
  before insert or update of teacher_id on public.teacher_positions
  for each row execute function public.ensure_teacher_position_is_guru();

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu kembali ke cek jabatan hardcode)
-- ------------------------------------------------------------------------------
-- 1) Jalankan ulang definisi can_manage_announcements, can_record_tahfidz,
--    is_finance_staff dari 005_functions_triggers.sql.
-- 2) Jalankan ulang policy berikut dari 006_rls_policies.sql: "Period settings write",
--    "Grades read policy", "Teacher attendances read", "Student attendances read",
--    "Materials read policy", "Assignments read policy", "Submissions read policy",
--    "Students read policy", "Positions admin write", "Teacher positions admin write".
-- 3) Lalu:
--    drop trigger if exists ensure_teacher_position_is_guru on public.teacher_positions;
--    drop function if exists public.ensure_teacher_position_is_guru();
--    drop table if exists public.position_permissions;
--    drop function if exists public.has_permission(text);
--    drop table if exists public.permissions;
-- ==============================================================================
