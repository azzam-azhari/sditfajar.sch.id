import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { buildYouTubeEmbedUrl, buildYouTubeWatchUrl } from '@/lib/youtube';

export const HOMEPAGE_CONTENT_TAG = 'homepage-content';

export interface HomepageVideoContent {
  videoId: string;
  embedUrl: string;
  customWatchUrl: string | null;
  watchUrl: string;
  title: string;
  description: string;
  updatedAt: string | null;
}

export const DEFAULT_HOMEPAGE_VIDEO: HomepageVideoContent = {
  videoId: 'DZQvwymUcLw',
  embedUrl: buildYouTubeEmbedUrl('DZQvwymUcLw'),
  customWatchUrl: null,
  watchUrl: buildYouTubeWatchUrl('DZQvwymUcLw'),
  title: 'THANKS THE MEMORIES || LAST CHAPTER SIXCLASS 2026',
  description:
    "Kenangan perpisahan murid kelas 6 angkatan 2026. Video ini merangkum perjalanan enam tahun mereka di SDIT Fajar — belajar, menghafal Al-Qur'an, dan tumbuh bersama para guru — sebelum melangkah ke jenjang berikutnya.",
  updatedAt: null,
};

export function mapHomepageContentRow(
  row: {
    youtube_video_id: string;
    youtube_source_url: string;
    youtube_watch_url?: string | null;
    video_title: string;
    video_description: string;
    updated_at: string;
  } | null
): HomepageVideoContent {
  if (!row) return DEFAULT_HOMEPAGE_VIDEO;
  const customWatchUrl = row.youtube_watch_url || null;
  return {
    videoId: row.youtube_video_id,
    embedUrl: buildYouTubeEmbedUrl(row.youtube_video_id),
    customWatchUrl,
    watchUrl: customWatchUrl ?? buildYouTubeWatchUrl(row.youtube_video_id),
    title: row.video_title,
    description: row.video_description,
    updatedAt: row.updated_at,
  };
}

/**
 * Konten video YouTube publik di beranda (`Informasi Terkini`), di-cache lintas request.
 * Diperbarui segera saat Admin/Super Admin menyimpan lewat `updateTag(HOMEPAGE_CONTENT_TAG)`.
 */
export async function getHomepageVideoContent(): Promise<HomepageVideoContent> {
  'use cache';
  cacheLife('minutes');
  cacheTag(HOMEPAGE_CONTENT_TAG);

  const { data } = await createAdminClient()
    .from('homepage_contents')
    .select(
      'youtube_video_id, youtube_source_url, youtube_watch_url, video_title, video_description, updated_at'
    )
    .eq('singleton_key', 'main')
    .maybeSingle();

  return mapHomepageContentRow(data);
}
