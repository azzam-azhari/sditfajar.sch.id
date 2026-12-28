import { notFound, redirect } from 'next/navigation';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { roleHasAllPermissions } from '@/constants/permissions';
import { NewsEditor } from '../../_components/news-editor';
import { EditorHeader } from '../../_components/editor-header';
import type { NewsItem } from '../../_components/berita-client';

export const instant = false;

export default async function EditBeritaPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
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
      author_id,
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

  if (!roleHasAllPermissions(profile.role) && post.author_id !== user.id) {
    redirect('/dashboard/berita');
  }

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
