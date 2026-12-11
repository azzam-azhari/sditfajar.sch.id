-- ==============================================================================
-- 034 — Kembalikan policy baca admission_waves seperti sebelum 033
-- Versi awal 033 yang dijalankan di produksi menggabungkan "Admission waves spmb
-- read" (authenticated) ke "Admission waves public read" (public). Akibatnya query
-- anon (halaman publik /spmb) gagal karena anon tidak boleh mengeksekusi
-- has_permission(). File 033 sudah diperbaiki agar tidak menggabungkannya; file ini
-- memulihkan produksi dan aman dijalankan di database yang sudah benar.
-- ==============================================================================

alter policy "Admission waves public read" on public.admission_waves
  using (((status = 'open'::public.admission_wave_status) and (is_active = true)) or public.is_admin_or_super());
drop policy if exists "Admission waves spmb read" on public.admission_waves;
create policy "Admission waves spmb read" on public.admission_waves
  for select to authenticated
  using (public.has_permission('spmb.kelola'::text));
