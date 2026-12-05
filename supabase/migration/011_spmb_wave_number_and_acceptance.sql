-- ==============================================================================
-- 011 - SPMB: nomor registrasi per gelombang + status "Diterima" sebelum promosi
-- Idempotent: aman dijalankan ulang. Jalankan SEBELUM men-deploy kode yang memakainya.
--
-- 1. Nomor registrasi baru: SPMB-<tahun mulai TA>-G<no gelombang>-<urut 4 digit per gelombang>,
--    contoh SPMB-2026-G1-0001. Tahun diambil dari tahun ajaran gelombang (bukan tanggal daftar)
--    agar gelombang yang melewati pergantian tahun tetap memakai satu awalan dan nomor
--    tidak bentrok antar tahun ajaran. Nomor lama (SPMB-YYYY-XXXX) tidak diubah.
-- 2. status 'approved' kini berarti "Diterima" (bisa diumumkan) dan BELUM tentu sudah
--    menjadi murid aktif. Promosi dicatat terpisah di promoted_at / promoted_student_id.
--
-- Rollback (bila perlu kembali ke kode lama):
--   drop function if exists public.generate_registration_number(uuid);
--   drop table if exists public.admission_wave_counters;
--   alter table public.student_registration_applications
--     drop column if exists promoted_student_id, drop column if exists promoted_at;
--   (Kode lama menganggap semua 'approved' sudah dipromosikan; promosikan dulu
--    pendaftar 'approved' yang promoted_at-nya masih kosong sebelum rollback.)
-- ==============================================================================

-- 1. Penanda promosi
alter table public.student_registration_applications
  add column if not exists promoted_at timestamptz,
  add column if not exists promoted_student_id uuid references public.students(id) on delete set null;

-- Data lama: semua 'approved' dibuat oleh alur promosi lama, jadi sudah menjadi murid.
update public.student_registration_applications a
set promoted_at = coalesce(a.reviewed_at, a.updated_at)
where a.status = 'approved' and a.promoted_at is null;

-- Tautkan ke murid lewat audit log promosi (entity_id = students.id).
update public.student_registration_applications a
set promoted_student_id = l.entity_id
from public.audit_logs l
where l.action = 'promote_spmb_to_student'
  and l.metadata ->> 'application_id' = a.id::text
  and a.promoted_student_id is null
  and exists (select 1 from public.students s where s.id = l.entity_id);

-- 2. Penghitung nomor urut per gelombang (aman konkurensi lewat upsert atomik)
create table if not exists public.admission_wave_counters (
  admission_wave_id uuid primary key references public.admission_waves(id) on delete cascade,
  last_value int not null default 0
);

-- Hanya diakses fungsi security definer di bawah; tanpa policy = tertutup untuk anon/authenticated.
alter table public.admission_wave_counters enable row level security;

create or replace function public.generate_registration_number(p_wave_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year text;
  v_wave int;
  v_seq int;
begin
  select to_char(y.start_date, 'YYYY'), w.wave_number
    into v_year, v_wave
  from public.admission_waves w
  join public.academic_years y on y.id = w.academic_year_id
  where w.id = p_wave_id;

  if v_wave is null then
    raise exception 'Gelombang SPMB % tidak ditemukan', p_wave_id;
  end if;

  insert into public.admission_wave_counters as c (admission_wave_id, last_value)
  values (p_wave_id, 1)
  on conflict (admission_wave_id) do update set last_value = c.last_value + 1
  returning c.last_value into v_seq;

  return 'SPMB-' || v_year || '-G' || v_wave || '-' || lpad(v_seq::text, 4, '0');
end;
$$;

revoke all on function public.generate_registration_number(uuid) from public, anon, authenticated;
grant execute on function public.generate_registration_number(uuid) to service_role;

-- Fungsi lama tanpa argumen sengaja dipertahankan agar kode versi lama tetap jalan
-- selama masa transisi deploy. Hapus setelah kode baru live:
--   drop function if exists public.generate_registration_number();
