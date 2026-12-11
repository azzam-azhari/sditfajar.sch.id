-- ==============================================================================
-- 032 — Ringkasan Al-Qur'an dihitung di database (AUDIT P5)
-- Halaman Tahfidz guru sebelumnya memuat SELURUH riwayat setoran semua murid
-- hanya untuk rekap koordinator dan batas terakhir murid binaan.
-- Kedua fungsi SECURITY INVOKER: RLS tabel *_records tetap berlaku untuk
-- pemanggil, jadi hasilnya sama dengan query langsung dari aplikasi.
-- ==============================================================================

-- Rekap tahfidz per murid: jumlah setoran, ayat, halaman, surah tertinggi
-- (juz naik monoton terhadap nomor surah), dan setoran terakhir.
create or replace function public.tahfidz_recap(p_student_ids uuid[])
returns table (
  student_id uuid,
  records integer,
  ayat integer,
  pages numeric,
  max_surah integer,
  last_record_date date,
  last_surah integer,
  last_ayat_start integer,
  last_ayat_end integer,
  last_predicate public.tahfidz_predicate
)
language sql stable security invoker set search_path = public
as $$
  select
    agg.student_id, agg.records, agg.ayat, agg.pages, agg.max_surah,
    last.record_date, last.surah_number, last.ayat_start, last.ayat_end, last.predicate
  from (
    select r.student_id,
           count(*)::integer as records,
           sum(r.ayat_end - r.ayat_start + 1)::integer as ayat,
           coalesce(sum(r.pages), 0) as pages,
           max(r.surah_number) as max_surah
    from public.tahfidz_records r
    where r.student_id = any(p_student_ids)
    group by r.student_id
  ) agg
  cross join lateral (
    select l.record_date, l.surah_number, l.ayat_start, l.ayat_end, l.predicate
    from public.tahfidz_records l
    where l.student_id = agg.student_id
    order by l.record_date desc, l.created_at desc
    limit 1
  ) last;
$$;

-- Setoran terakhir per murid untuk tiap jenis (tilawah, tahsin, tahfidz).
create or replace function public.quran_latest_records(p_student_ids uuid[])
returns table (kind text, student_id uuid, record jsonb)
language sql stable security invoker set search_path = public
as $$
  (select distinct on (r.student_id) 'tahfidz', r.student_id, to_jsonb(r)
     from public.tahfidz_records r where r.student_id = any(p_student_ids)
     order by r.student_id, r.record_date desc, r.created_at desc)
  union all
  (select distinct on (r.student_id) 'tahsin', r.student_id, to_jsonb(r)
     from public.tahsin_records r where r.student_id = any(p_student_ids)
     order by r.student_id, r.record_date desc, r.created_at desc)
  union all
  (select distinct on (r.student_id) 'tilawah', r.student_id, to_jsonb(r)
     from public.tilawah_records r where r.student_id = any(p_student_ids)
     order by r.student_id, r.record_date desc, r.created_at desc);
$$;

revoke all on function public.tahfidz_recap(uuid[]) from public, anon;
revoke all on function public.quran_latest_records(uuid[]) from public, anon;
grant execute on function public.tahfidz_recap(uuid[]) to authenticated;
grant execute on function public.quran_latest_records(uuid[]) to authenticated;
