'use server';

import { createClient } from '@/lib/supabase/server';
import { dbError, expireTag, writeAudit, invalidIdError } from '@/lib/actions/helpers';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { type UserRole } from '@/constants/auth';
import { roleHasAllPermissions } from '@/constants/permissions';
import { ActionResult } from '@/types/action.types';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'crypto';
import { newsPostSchema, NewsPostInput } from '@/validations/news.schema';
import { contentMatchesMime, deleteStorageFile, isPathInFolder, uploadStorageFile, validateFileServer } from '@/lib/supabase/storage';
import { compressNewsCoverBuffer, toWebpFilename } from '@/lib/images/compress-news-cover';

const NEWS_STAFF_ROLES: UserRole[] = ['super_admin', 'admin', 'guru'];
const NEWS_DASHBOARD_PATH = '/dashboard/berita';

type CoverChange = { file: File | null; remove: boolean };

/** Kompres dan unggah cover baru sebagai WebP ke bucket publik `images` di bawah `news/<id>/`. */
async function uploadNewsCover(file: File, newsId: string): Promise<{ cover_url: string; cover_path: string }> {
  const rawBuffer = Buffer.from(await file.arrayBuffer());
  const validation = validateFileServer(file.name, file.type, rawBuffer.byteLength, 'images');
  if (!validation.valid) {
    throw new Error(validation.error);
  }
  if (!contentMatchesMime(rawBuffer.subarray(0, 16), file.type)) {
    throw new Error('Isi berkas tidak sesuai dengan formatnya. Pastikan berkas tidak rusak atau diganti ekstensinya.');
  }

  const { buffer, mimeType } = await compressNewsCoverBuffer(rawBuffer);
  const webpName = toWebpFilename(file.name);
  const res = await uploadStorageFile(
    'images',
    `news/${newsId}/${randomUUID()}-${webpName}`,
    buffer,
    webpName,
    mimeType,
    buffer.byteLength,
    { skipCompression: true }
  );
  return { cover_url: res.publicUrl ?? '', cover_path: res.path };
}

/** Hanya berkas milik artikel berita terkait (`news/<id>/`) yang boleh dihapus dari storage. */
async function removeNewsCover(newsId: string, path: string | null | undefined) {
  if (!path || !isPathInFolder(path, `news/${newsId}`)) return;
  await deleteStorageFile('images', path).catch((err) =>
    console.warn('[Berita] Gagal menghapus cover lama:', err instanceof Error ? err.message : err)
  );
}

const hasFile = (file: File | null): file is File => Boolean(file && file.size > 0);

export async function createNewsAction(
  input: NewsPostInput,
  cover: File | null = null
): Promise<ActionResult<{ id: string }>> {
  const { user } = await requireRole(NEWS_STAFF_ROLES);
  if (!(await allowRequest('newsWrite', user.id))) {
    return rateLimitedError('Terlalu banyak permintaan penyimpanan berita. Silakan coba lagi nanti.');
  }
  const parsed = newsPostSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Data artikel berita tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  const supabase = await createClient();

  const isPublished = parsed.data.status === 'published';
  const publishedAt = isPublished ? new Date().toISOString() : null;

  const id = randomUUID();
  let coverValues: { cover_url: string | null; cover_path: string | null } = { cover_url: null, cover_path: null };
  if (hasFile(cover)) {
    try {
      coverValues = await uploadNewsCover(cover, id);
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Gagal mengunggah cover.', code: 'VALIDATION_ERROR' };
    }
  }

  const { data, error } = await supabase
    .from('news_posts')
    .insert({
      id,
      title: parsed.data.title,
      slug: parsed.data.slug,
      excerpt: parsed.data.excerpt || null,
      content: parsed.data.content,
      ...coverValues,
      status: parsed.data.status,
      author_id: user.id,
      published_at: publishedAt,
    })
    .select('id')
    .single();

  if (error || !data) {
    await removeNewsCover(id, coverValues.cover_path);
    return dbError(error, 'Gagal menyimpan artikel berita.');
  }

  await writeAudit('create_news_post', 'news_posts', data.id, { title: parsed.data.title, status: parsed.data.status });

  expireTag('news');
  revalidatePath(NEWS_DASHBOARD_PATH);
  revalidatePath('/berita');
  return { success: true, data: { id: data.id }, message: 'Artikel berita berhasil disimpan.' };
}

export async function updateNewsAction(
  id: string,
  input: NewsPostInput,
  coverChange: CoverChange = { file: null, remove: false }
): Promise<ActionResult<void>> {
  const { user, profile } = await requireRole(NEWS_STAFF_ROLES);
  if (!(await allowRequest('newsWrite', user.id))) {
    return rateLimitedError('Terlalu banyak permintaan penyimpanan berita. Silakan coba lagi nanti.');
  }
  const invalidId = invalidIdError(id);
  if (invalidId) return invalidId;
  const parsed = newsPostSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'Data artikel berita tidak valid.',
      fieldErrors: parsed.error.flatten().fieldErrors,
      code: 'VALIDATION_ERROR',
    };
  }

  const supabase = await createClient();

  const { data: current } = await supabase
    .from('news_posts')
    .select('author_id, cover_path, slug, published_at')
    .eq('id', id)
    .maybeSingle();
  if (!current) return { success: false, error: 'Artikel berita tidak ditemukan.', code: 'NOT_FOUND' };

  if (!roleHasAllPermissions(profile.role) && current.author_id !== user.id) {
    return {
      success: false,
      error: 'Anda hanya dapat mengubah artikel berita yang Anda buat sendiri.',
      code: 'FORBIDDEN',
    };
  }

  const isPublished = parsed.data.status === 'published';
  const publishedAt = isPublished ? (current.published_at ?? new Date().toISOString()) : null;

  let coverValues: { cover_url?: string | null; cover_path?: string | null } = {};
  if (hasFile(coverChange.file)) {
    try {
      coverValues = await uploadNewsCover(coverChange.file, id);
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Gagal mengunggah cover.', code: 'VALIDATION_ERROR' };
    }
  } else if (coverChange.remove) {
    coverValues = { cover_url: null, cover_path: null };
  }

  const { data: updated, error } = await supabase
    .from('news_posts')
    .update({
      title: parsed.data.title,
      slug: parsed.data.slug,
      excerpt: parsed.data.excerpt || null,
      content: parsed.data.content,
      ...coverValues,
      status: parsed.data.status,
      published_at: publishedAt,
    })
    .eq('id', id)
    .select('id');

  if (error || !updated?.length) {
    await removeNewsCover(id, coverValues.cover_path);
    return error
      ? dbError(error, 'Gagal memperbarui artikel berita.')
      : {
          success: false,
          error: 'Anda hanya dapat mengubah artikel berita yang Anda buat sendiri.',
          code: 'FORBIDDEN',
        };
  }
  if ('cover_path' in coverValues) await removeNewsCover(id, current.cover_path);

  await writeAudit('update_news_post', 'news_posts', id, { title: parsed.data.title, status: parsed.data.status });

  expireTag('news');
  expireTag(`news:${parsed.data.slug}`);
  revalidatePath(NEWS_DASHBOARD_PATH);
  revalidatePath(`${NEWS_DASHBOARD_PATH}/${id}/edit`);
  revalidatePath('/berita');
  revalidatePath(`/berita/${parsed.data.slug}`);
  revalidatePath(`/berita/${parsed.data.slug}/og.jpg`);
  if (current.slug && current.slug !== parsed.data.slug) {
    expireTag(`news:${current.slug}`);
    revalidatePath(`/berita/${current.slug}`);
    revalidatePath(`/berita/${current.slug}/og.jpg`);
  }
  return { success: true, data: undefined, message: 'Artikel berita berhasil diperbarui.' };
}

export async function deleteNewsAction(id: string): Promise<ActionResult<void>> {
  const { user, profile } = await requireRole(NEWS_STAFF_ROLES);
  const invalidId = invalidIdError(id);
  if (invalidId) return invalidId;
  const supabase = await createClient();

  const { data: current } = await supabase
    .from('news_posts')
    .select('author_id, cover_path, slug')
    .eq('id', id)
    .maybeSingle();
  if (!current) {
    return { success: false, error: 'Artikel berita tidak ditemukan.', code: 'NOT_FOUND' };
  }

  if (!roleHasAllPermissions(profile.role) && current.author_id !== user.id) {
    return {
      success: false,
      error: 'Anda hanya dapat menghapus artikel berita yang Anda buat sendiri.',
      code: 'FORBIDDEN',
    };
  }

  const { data: deleted, error } = await supabase
    .from('news_posts')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) {
    return dbError(error, 'Gagal menghapus artikel berita.');
  }
  if (!deleted?.length) {
    return {
      success: false,
      error: 'Anda hanya dapat menghapus artikel berita yang Anda buat sendiri.',
      code: 'FORBIDDEN',
    };
  }
  await removeNewsCover(id, current.cover_path);

  await writeAudit('delete_news_post', 'news_posts', id);

  expireTag('news');
  if (current.slug) {
    expireTag(`news:${current.slug}`);
    revalidatePath(`/berita/${current.slug}`);
    revalidatePath(`/berita/${current.slug}/og.jpg`);
  }
  revalidatePath(NEWS_DASHBOARD_PATH);
  revalidatePath('/berita');
  return { success: true, data: undefined, message: 'Artikel berita berhasil dihapus.' };
}
