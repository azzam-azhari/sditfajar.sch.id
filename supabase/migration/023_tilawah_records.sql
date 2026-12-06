-- ==============================================================================
-- 023 - CATATAN BACAAN AL-QUR'AN (TILAWAH)
-- Murid membaca dari mushaf (bukan hafalan): rentang surah+ayat mulai s.d. surah+ayat
-- selesai, nilai per aspek opsional, dan predikat. Hak catat sama dengan setoran
-- tahfidz/tahsin lewat can_record_tahfidz(): wali kelas, pengampu Tahfidz,
-- Pengajar Tahsin (murid binaan), dan koordinator tahfidz.
-- Batas jumlah ayat per surah divalidasi di aplikasi (src/constants/quran.ts).
-- Aman dijalankan ulang (idempotent). Rollback: lihat blok di akhir file.
-- Butuh: 022_pengajar_tahsin.sql.
-- ==============================================================================

create table if not exists public.tilawah_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  surah_start int not null check (surah_start between 1 and 114),
  ayat_start int not null check (ayat_start >= 1),
  surah_end int not null check (surah_end between 1 and 114),
  ayat_end int not null check (ayat_end >= 1),
  score_tajwid int check (score_tajwid between 0 and 100),
  score_makhraj int check (score_makhraj between 0 and 100),
  score_kelancaran int check (score_kelancaran between 0 and 100),
  predicate tahfidz_predicate not null default 'jayyid',
  record_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_tilawah_range check ((surah_end, ayat_end) >= (surah_start, ayat_start))
);

create index if not exists idx_tilawah_records_student on public.tilawah_records(student_id, record_date desc);

drop trigger if exists set_tilawah_records_updated_at on public.tilawah_records;
create trigger set_tilawah_records_updated_at
  before update on public.tilawah_records
  for each row execute function public.handle_updated_at();

alter table public.tilawah_records enable row level security;

drop policy if exists "Tilawah records write" on public.tilawah_records;
create policy "Tilawah records write"
  on public.tilawah_records for all
  to authenticated
  using (public.is_admin_or_super() or (public.can_record_tahfidz(student_id) and teacher_id = auth.uid()))
  with check (public.is_admin_or_super() or (public.can_record_tahfidz(student_id) and teacher_id = auth.uid()));

drop policy if exists "Tilawah records read" on public.tilawah_records;
create policy "Tilawah records read"
  on public.tilawah_records for select
  to authenticated
  using (
    public.can_record_tahfidz(student_id)
    or teacher_id = auth.uid()
    or exists (select 1 from public.students s where s.id = tilawah_records.student_id and s.profile_id = auth.uid())
    or exists (
      select 1 from public.parent_students ps
      join public.parents p on p.id = ps.parent_id
      where ps.student_id = tilawah_records.student_id and p.profile_id = auth.uid()
    )
  );

-- ==============================================================================
-- ROLLBACK (jalankan manual bila perlu; menghapus semua catatan bacaan)
-- ------------------------------------------------------------------------------
--   drop table if exists public.tilawah_records;
-- ==============================================================================
