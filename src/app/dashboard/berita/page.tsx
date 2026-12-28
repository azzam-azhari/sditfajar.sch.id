import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { roleHasAllPermissions } from '@/constants/permissions';
import { BeritaClient, NewsItem } from './_components/berita-client';

export const instant = false;

export default async function BeritaDashboardPage() {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const canManageAll = roleHasAllPermissions(profile.role);
  const supabase = await createClient();

  const { data: posts } = await supabase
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
    .order('created_at', { ascending: false });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Manajemen Publikasi Berita Sekolah
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          {canManageAll
            ? 'Tulis dan kelola warta kegiatan, prestasi murid, dan pengumuman resmi yang tayang pada portal publik SDIT Fajar.'
            : 'Tulis dan publikasikan warta kegiatan sekolah ke portal publik SDIT Fajar. Anda dapat mengubah atau menghapus artikel yang Anda buat sendiri.'}
        </p>
      </div>

      <BeritaClient
        posts={(posts as unknown as NewsItem[]) || []}
        currentUserId={user.id}
        canManageAll={canManageAll}
      />
    </div>
  );
}
