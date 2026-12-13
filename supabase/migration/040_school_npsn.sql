-- ==============================================================================
-- 040 - NPSN SEKOLAH
-- Kolom npsn (8 digit) pada school_settings, diatur lewat /dashboard/super-admin/settings.
-- Baris yang ada diisi nilai yang selama ini dipakai di situs publik. Aman diulang.
-- Rollback: alter table public.school_settings drop column npsn;
-- ==============================================================================

alter table public.school_settings add column if not exists npsn text;
alter table public.school_settings drop constraint if exists school_settings_npsn_format;
alter table public.school_settings add constraint school_settings_npsn_format check (npsn is null or npsn ~ '^\d{8}$');
update public.school_settings set npsn = '10814529' where npsn is null;
