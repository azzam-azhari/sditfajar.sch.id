import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { SCHOOL } from '@/lib/seo/site';
import { jakartaYear } from '@/lib/date';

/**
 * Data referensi sekolah yang jarang berubah (tahun ajaran, semester aktif), di-cache
 * lintas request. Isinya sama untuk semua pengguna dan tidak rahasia, jadi dibaca dengan
 * admin client (tanpa cookie, syarat 'use cache'). Aksi yang mengubahnya memanggil
 * updateTag(ACADEMIC_PERIOD_TAG); perubahan langsung lewat SQL Editor terlihat dalam hitungan menit.
 */
export const ACADEMIC_PERIOD_TAG = 'academic-periods';

/** Daftar tahun ajaran untuk pemilih di header dashboard (admin). */
export async function getAcademicYearOptions(): Promise<{ id: string; name: string; is_active: boolean }[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag(ACADEMIC_PERIOD_TAG);
  const { data } = await createAdminClient()
    .from('academic_years')
    .select('id, name, is_active')
    .order('start_date', { ascending: false });
  return data ?? [];
}

/** Tahun ajaran aktif beserta rentang tanggalnya. */
export async function getActiveAcademicYear(): Promise<{
  id: string;
  name: string;
  start_date: string;
  end_date: string;
} | null> {
  'use cache';
  cacheLife('minutes');
  cacheTag(ACADEMIC_PERIOD_TAG);
  const { data } = await createAdminClient()
    .from('academic_years')
    .select('id, name, start_date, end_date')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();
  return data ?? null;
}

/** Semester aktif pada tahun ajaran aktif. */
export async function getActiveSemester(): Promise<{ id: string; name: string; academic_year_id: string } | null> {
  'use cache';
  cacheLife('minutes');
  cacheTag(ACADEMIC_PERIOD_TAG);
  const { data } = await createAdminClient()
    .from('semesters')
    .select('id, name, academic_year_id, academic_years!inner(is_active)')
    .eq('is_active', true)
    .eq('academic_years.is_active', true)
    .limit(1)
    .maybeSingle();
  return data ? { id: data.id, name: data.name, academic_year_id: data.academic_year_id } : null;
}

export const SCHOOL_NPSN_TAG = 'school-npsn';

/** NPSN sekolah dari Pengaturan Super Admin (publik); jatuh ke konstanta SEO bila belum diisi. */
export async function getSchoolNpsn(): Promise<string> {
  'use cache';
  cacheLife('minutes');
  cacheTag(SCHOOL_NPSN_TAG);
  const { data } = await createAdminClient().from('school_settings').select('npsn').limit(1).maybeSingle();
  return data?.npsn || SCHOOL.npsn;
}

/** Tahun kalender aktif di Asia/Jakarta untuk tampilan publik (di-cache per menit). */
export async function getJakartaYear(): Promise<number> {
  'use cache';
  cacheLife('minutes');
  return jakartaYear();
}
