import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { NewsEditor } from '../../_components/news-editor';
import { EditorHeader } from '../../_components/editor-header';
import type { NewsItem } from '../../_components/berita-client';

export const instant = false;

export default async function EditBeritaPage({ params }: { params: Promise<{ id: string }> }) {
  const { profile } = await requireRole(['admin', 'super_admin']);
  const { id } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from('news_posts')
    .select(`
      id,
      title,
      slug,
      excerpt,
      content,
      cover_url,
      cover_path,
      status,
      published_at,
      created_at,
      profiles (
        name
      )
    `)
    .eq('id', id)
    .maybeSingle();

  if (!data) notFound();
  const post = data as unknown as NewsItem;

  return (
    <div className="space-y-6">
      <EditorHeader title="Edit Artikel Berita" />
      <NewsEditor
        post={post}
        authorName={post.profiles?.name || profile.name || 'Humas SDIT Fajar'}
        previewDate={post.published_at ?? new Date().toISOString()}
      />
    </div>
  );
}
