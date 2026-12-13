-- ==============================================================================
-- 041 - KALENDER SEMESTER (GANJIL / GENAP)
-- Membakukan semester lama ("Semester 1/2" atau Ganjil/Genap) menjadi
-- "Semester Ganjil" / "Semester Genap" dengan tanggal sesuai kalender akademik:
--   Ganjil: 13 Juli – 23 Desember tahun awal;  Genap: 11 Januari – 25 Juni tahun akhir.
-- Tahun awal diambil dari nama tahun ajaran ("2026/2027"), cadangan: tahun tanggal mulai.
-- Hanya baris yang namanya dikenali (1/2/ganjil/genap). Aman diulang.
-- Rollback: tidak ada (tanggal & nama lama tidak disimpan); ubah lewat halaman Tahun Ajaran.
-- ==============================================================================

with calc as (
  select
    s.id,
    case
      when lower(s.name) ~ '(^|\W)(genap|2|ii)(\W|$)' then 'Genap'
      when lower(s.name) ~ '(^|\W)(ganjil|1|i)(\W|$)' then 'Ganjil'
    end as term,
    coalesce(nullif(substring(ay.name from '^\s*(\d{4})'), '')::int, extract(year from ay.start_date)::int) as y
  from public.semesters s
  join public.academic_years ay on ay.id = s.academic_year_id
)
update public.semesters s
set name = 'Semester ' || c.term,
    start_date = case c.term when 'Ganjil' then make_date(c.y, 7, 13) else make_date(c.y + 1, 1, 11) end,
    end_date   = case c.term when 'Ganjil' then make_date(c.y, 12, 23) else make_date(c.y + 1, 6, 25) end
from calc c
where s.id = c.id and c.term is not null;
