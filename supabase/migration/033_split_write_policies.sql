-- ==============================================================================
-- 033 — Pecah policy "FOR ALL" agar tiap SELECT hanya dicek satu policy (AUDIT P11)
-- Advisor Supabase "multiple_permissive_policies": 33 tabel punya policy tulis
-- FOR ALL yang ikut berlaku untuk SELECT, sehingga setiap baris yang dibaca dicek
-- dua policy (atau lebih).
--
-- Hak akses TIDAK berubah:
-- * Policy FOR ALL diganti tiga policy INSERT/UPDATE/DELETE dengan ekspresi yang
--   sama persis (disalin dari pg_policies saat migration dijalankan).
-- * Bagian SELECT dari policy tulis dibuang karena sudah tercakup policy baca di
--   tiap tabel (dicek satu per satu saat audit): policy baca bernilai `true`,
--   memuat `is_admin_or_super()`, atau memuat fungsi yang bernilai true untuk
--   admin (has_permission → can_manage_announcements / is_finance_staff /
--   can_record_tahfidz), dan cakupan guru sendiri / wali kelas
--   (current_teacher_id) sudah termasuk klausa baca "teacher.profile_id = auth.uid()".
-- * Dua policy SELECT dalam satu tabel digabung dengan OR (ekuivalen untuk
--   policy permissive), begitu pula dua policy UPDATE pada tahsin_students.
-- Aman diulang: policy lama di-drop dengan IF EXISTS, yang baru dibuat ulang.
-- ==============================================================================

do $$
declare
  target record;
  q text;
  wc text;
  roles text;
begin
  for target in
    select * from (values
      ('academic_years', 'Academic years admin write'),
      ('admission_waves', 'Admission waves admin write'),
      ('announcements', 'Announcements manage'),
      ('assignments', 'Assignments manage assigned teaching'),
      ('class_students', 'Class students admin write'),
      ('classes', 'Classes admin write'),
      ('classrooms', 'Classrooms admin write'),
      ('grades', 'Grades manage assigned teaching'),
      ('marketplace_order_items', 'Marketplace order items admin write'),
      ('marketplace_products', 'Marketplace products admin write'),
      ('materials', 'Materials manage assigned teaching'),
      ('news_posts', 'News posts admin write'),
      ('parent_students', 'Parent students admin write'),
      ('parents', 'Parents admin write'),
      ('payment_invoices', 'Invoices admin write'),
      ('payment_receipts', 'Receipts admin manage'),
      ('position_permissions', 'Position permissions write'),
      ('positions', 'Positions admin write'),
      ('schedules', 'Schedules admin write'),
      ('school_period_settings', 'Period settings write'),
      ('school_settings', 'School settings super admin only write'),
      ('semesters', 'Semesters admin write'),
      ('student_attendances', 'Student attendance assigned teacher or homeroom'),
      ('students', 'Students admin write'),
      ('subjects', 'Subjects admin write'),
      ('tahfidz_records', 'Tahfidz records write'),
      ('tahsin_records', 'Tahsin records write'),
      ('tahsin_students', 'Tahsin students admin write'),
      ('teacher_positions', 'Teacher positions admin write'),
      ('teachers', 'Teachers admin write'),
      ('teaching_assignments', 'Teaching assignments admin write'),
      ('tilawah_records', 'Tilawah records write')
    ) as t(tbl, pol)
  loop
    select p.qual, coalesce(p.with_check, p.qual), array_to_string(array(select quote_ident(r) from unnest(p.roles) r), ', ')
      into q, wc, roles
      from pg_policies p
     where p.schemaname = 'public' and p.tablename = target.tbl and p.policyname = target.pol and p.cmd = 'ALL';
    continue when q is null; -- sudah dipecah (migration diulang)

    execute format('drop policy %I on public.%I', target.pol, target.tbl);
    execute format('drop policy if exists %I on public.%I', target.pol || ' insert', target.tbl);
    execute format('drop policy if exists %I on public.%I', target.pol || ' update', target.tbl);
    execute format('drop policy if exists %I on public.%I', target.pol || ' delete', target.tbl);
    execute format('create policy %I on public.%I for insert to %s with check (%s)', target.pol || ' insert', target.tbl, roles, wc);
    -- UPDATE tahsin_students digabung ke "Tahsin students release own" di bawah.
    if target.tbl <> 'tahsin_students' then
      execute format('create policy %I on public.%I for update to %s using (%s) with check (%s)', target.pol || ' update', target.tbl, roles, q, wc);
    end if;
    execute format('create policy %I on public.%I for delete to %s using (%s)', target.pol || ' delete', target.tbl, roles, q);
  end loop;
end $$;

-- tahsin_students: dua policy UPDATE (admin + guru melepas murid binaannya) digabung.
alter policy "Tahsin students release own" on public.tahsin_students
  using ((teacher_id = public.current_teacher_id()) or public.is_admin_or_super())
  with check ((teacher_id = public.current_teacher_id()) or public.is_admin_or_super());

-- Gabungkan policy SELECT ganda (ekspresi lama disalin dari pg_policies, lalu OR).
do $$
declare
  q text;
begin
  select qual into q from pg_policies
   where schemaname = 'public' and tablename = 'admission_waves' and policyname = 'Admission waves spmb read';
  if q is not null then
    execute format('alter policy %I on public.admission_waves using ((%s) or (%s))', 'Admission waves public read',
      (select qual from pg_policies where schemaname = 'public' and tablename = 'admission_waves' and policyname = 'Admission waves public read'), q);
    drop policy "Admission waves spmb read" on public.admission_waves;
  end if;

  select qual into q from pg_policies
   where schemaname = 'public' and tablename = 'students' and policyname = 'Students read pengajar tahsin';
  if q is not null then
    execute format('alter policy %I on public.students using ((%s) or (%s))', 'Students read policy',
      (select qual from pg_policies where schemaname = 'public' and tablename = 'students' and policyname = 'Students read policy'), q);
    drop policy "Students read pengajar tahsin" on public.students;
  end if;
end $$;
