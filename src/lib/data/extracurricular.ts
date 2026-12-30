import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { createPublicClient } from '@/lib/supabase/public';
import type { ExtracurricularIconKey } from '@/validations/extracurricular.schema';

export const PUBLIC_EXTRACURRICULARS_TAG = 'public-extracurriculars';

export interface PublicExtracurricular {
  id: string;
  slug: string;
  name: string;
  category: string;
  iconKey: ExtracurricularIconKey;
  schedule: string;
  target: string;
  desc: string;
  location: string | null;
  coachName: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
  imagePosition: string | null;
}

/**
 * Daftar ekstrakurikuler aktif yang ditampilkan pada halaman publik `/ekstrakurikuler`.
 * Menggunakan client anon tanpa cookie agar aman di dalam Next.js 16 `'use cache'`.
 */
export async function getPublicExtracurriculars(): Promise<PublicExtracurricular[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag(PUBLIC_EXTRACURRICULARS_TAG);

  const { data, error } = await createPublicClient()
    .from('extracurriculars')
    .select(
      'id, slug, name, category, icon_key, schedule_text, target_grades, description, location, coach_name, cover_url, cover_alt, cover_position'
    )
    .eq('is_active', true)
    .eq('show_on_public', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (error) {
    console.warn('[Extracurricular] Gagal memuat data publik:', error.message);
    return [];
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    iconKey: row.icon_key as ExtracurricularIconKey,
    schedule: row.schedule_text,
    target: row.target_grades,
    desc: row.description,
    location: row.location,
    coachName: row.coach_name,
    imageUrl: row.cover_url,
    imageAlt: row.cover_alt,
    imagePosition: row.cover_position,
  }));
}
