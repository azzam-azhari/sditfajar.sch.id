import { requireRole } from '@/lib/supabase/auth-helpers';
import { NewsEditor } from '../_components/news-editor';
import { EditorHeader } from '../_components/editor-header';

export const instant = false;

export default async function TulisBeritaPage() {
  const { profile } = await requireRole(['super_admin', 'admin', 'guru']);

  return (
    <div className="space-y-6">
      <EditorHeader title="Tulis Berita Baru" />
      <NewsEditor authorName={profile.name || 'Humas SDIT Fajar'} previewDate={new Date().toISOString()} />
    </div>
  );
}
