'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { dbError, validationError, writeAudit } from '@/lib/actions/helpers';
import {
  HOMEPAGE_CONTENT_TAG,
  mapHomepageContentRow,
  type HomepageVideoContent,
} from '@/lib/data/homepage-content';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { normalizeYouTubeUrl, parseYouTubeInput } from '@/lib/youtube';
import type { ActionResult } from '@/types/action.types';
import { homepageVideoSchema, type HomepageVideoInput } from '@/validations/content.schema';

export async function updateHomepageVideoAction(
  input: HomepageVideoInput
): Promise<ActionResult<HomepageVideoContent>> {
  const { user } = await requireRole(['admin', 'super_admin']);

  const parsed = homepageVideoSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const parsedYouTube = parseYouTubeInput(parsed.data.youtube_input);
  if (!parsedYouTube) {
    return validationError({
      youtube_input: [
        'Masukkan link embed YouTube, kode <iframe>, atau tautan video YouTube yang valid.',
      ],
    });
  }

  const customWatchUrl = parsed.data.youtube_watch_url
    ? normalizeYouTubeUrl(parsed.data.youtube_watch_url)
    : null;
  if (parsed.data.youtube_watch_url && !customWatchUrl) {
    return validationError({
      youtube_watch_url: [
        'URL tombol harus berupa tautan YouTube yang valid (youtube.com atau youtu.be).',
      ],
    });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('homepage_contents')
    .upsert(
      {
        singleton_key: 'main',
        youtube_video_id: parsedYouTube.videoId,
        youtube_source_url: parsedYouTube.embedUrl,
        youtube_watch_url: customWatchUrl,
        video_title: parsed.data.video_title,
        video_description: parsed.data.video_description,
        updated_by: user.id,
      },
      { onConflict: 'singleton_key' }
    )
    .select(
      'id, youtube_video_id, youtube_source_url, youtube_watch_url, video_title, video_description, updated_at'
    )
    .single();

  if (error || !data) {
    return dbError(error, 'Gagal menyimpan konten video beranda.');
  }

  await writeAudit('update_homepage_video', 'homepage_contents', data.id, {
    youtube_video_id: parsedYouTube.videoId,
    youtube_watch_url: customWatchUrl,
    video_title: parsed.data.video_title,
  });

  updateTag(HOMEPAGE_CONTENT_TAG);
  revalidatePath('/');
  revalidatePath('/dashboard/admin/konten');

  return {
    success: true,
    data: mapHomepageContentRow(data),
    message: 'Konten video beranda berhasil diperbarui.',
  };
}
