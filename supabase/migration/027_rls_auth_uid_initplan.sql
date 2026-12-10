-- ==============================================================================
-- 027 - RLS: auth.uid() DIEVALUASI SEKALI PER QUERY, BUKAN PER BARIS
-- Advisor Supabase "auth_rls_initplan": policy yang memanggil auth.uid() langsung
-- dievaluasi ulang untuk setiap baris. Membungkusnya menjadi (select auth.uid())
-- membuat Postgres menghitungnya sekali (initPlan). Nilainya sama persis, jadi
-- hak akses TIDAK berubah. Lihat:
-- https://supabase.com/docs/guides/database/postgres/row-level-security#call-functions-with-select
--
-- Cara kerja: untuk setiap policy di schema public yang masih memuat auth.uid()
-- "telanjang", ekspresi USING / WITH CHECK yang tersimpan dibaca dari pg_policies,
-- hanya teks auth.uid() yang dibungkus, lalu ALTER POLICY dengan ekspresi itu.
-- Nama, perintah, dan role policy tidak disentuh. Satu blok DO = atomik:
-- bila satu ALTER gagal, semuanya dibatalkan. Setiap policy yang diubah dicetak
-- lewat NOTICE.
--
-- Aman dijalankan ulang: policy yang sudah dibungkus tidak cocok lagi.
-- Rollback: jalankan ulang file migration asal policy (006, 012, 014, 021-023).
-- ==============================================================================

do $$
declare
  pol record;
  new_qual text;
  new_check text;
  stmt text;
begin
  for pol in
    select tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') ~ 'auth\.uid\(\)' or coalesce(with_check, '') ~ 'auth\.uid\(\)')
  loop
    -- Lindungi yang sudah dibungkus, bungkus yang telanjang, lalu kembalikan.
    new_qual := pol.qual;
    new_check := pol.with_check;
    if new_qual is not null then
      new_qual := replace(new_qual, '( SELECT auth.uid() AS uid)', '@@WRAPPED_UID@@');
      new_qual := replace(new_qual, 'auth.uid()', '( SELECT auth.uid() AS uid)');
      new_qual := replace(new_qual, '@@WRAPPED_UID@@', '( SELECT auth.uid() AS uid)');
    end if;
    if new_check is not null then
      new_check := replace(new_check, '( SELECT auth.uid() AS uid)', '@@WRAPPED_UID@@');
      new_check := replace(new_check, 'auth.uid()', '( SELECT auth.uid() AS uid)');
      new_check := replace(new_check, '@@WRAPPED_UID@@', '( SELECT auth.uid() AS uid)');
    end if;

    if new_qual is not distinct from pol.qual and new_check is not distinct from pol.with_check then
      continue; -- tidak ada auth.uid() telanjang
    end if;

    stmt := format('alter policy %I on public.%I', pol.policyname, pol.tablename);
    if new_qual is not null then
      stmt := stmt || format(' using (%s)', new_qual);
    end if;
    if new_check is not null then
      stmt := stmt || format(' with check (%s)', new_check);
    end if;

    execute stmt;
    raise notice 'RLS initplan: %.%', pol.tablename, pol.policyname;
  end loop;
end;
$$;
