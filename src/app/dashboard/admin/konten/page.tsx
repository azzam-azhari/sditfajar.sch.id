import { PageHeader } from '@/components/common/page-header';
import { mapHomepageContentRow } from '@/lib/data/homepage-content';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { HomepageContentForm } from './_components/homepage-content-form';

export const instant = false;

export default async function AdminKontenPage() {
  await requireRole(['admin', 'super_admin']);
  const supabase = await createClient();

  const { data } = await supabase
    .from('homepage_contents')
    .select(
      'youtube_video_id, youtube_source_url, youtube_watch_url, video_title, video_description, updated_at'
    )
    .eq('singleton_key', 'main')
    .maybeSingle();

  const initialContent = mapHomepageContentRow(data);

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Konten Beranda"
        description="Kelola video YouTube, judul, dan deskripsi pada bagian Informasi Terkini di halaman beranda publik."
        badge="Portal Publik"
      />
      <HomepageContentForm initialContent={initialContent} />
    </div>
  );
}
