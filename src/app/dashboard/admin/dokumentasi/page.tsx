import { requireRole } from '@/lib/supabase/auth-helpers';
import { PageHeader } from '@/components/common/page-header';
import { DocumentationClient } from './_components/documentation-client';

export const instant = false;

export default async function AdminDokumentasiPage() {
  const { profile } = await requireRole(['admin', 'super_admin']);
  const isSuperAdmin = profile.role === 'super_admin';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dokumentasi Proyek"
        description="Panduan operasional sekolah, dampak pergantian Tahun Ajaran & Semester, matriks peran/hak akses, peta fitur, serta referensi teknis website SDIT Fajar."
      />
      <DocumentationClient isSuperAdmin={isSuperAdmin} />
    </div>
  );
}
