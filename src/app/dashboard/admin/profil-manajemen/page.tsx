import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import {
  mapManagementMemberRow,
  mapManagementSettingsRow,
} from '@/lib/data/management-profile';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import {
  ManagementProfileClient,
  type TeacherPresetOption,
} from './_components/management-profile-client';

export const instant = false;

export default async function AdminProfilManajemenPage() {
  await requireRole(['admin', 'super_admin']);
  const supabase = await createClient();

  const [settingsRes, membersRes, teachersRes] = await Promise.all([
    supabase
      .from('management_page_settings')
      .select(
        'page_badge, page_title, page_description, leaders_eyebrow, leaders_title, teachers_eyebrow, teachers_title, teachers_subtitle, commitment_title, commitment_description, updated_at'
      )
      .eq('singleton_key', 'main')
      .maybeSingle(),
    supabase
      .from('management_members')
      .select(
        'id, category, name, role_title, education, description, photo_url, photo_path, sort_order, is_active, created_at, updated_at'
      )
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('teachers')
      .select(
        `
        id,
        last_education,
        education_major,
        university,
        bio,
        profiles ( name, avatar_url ),
        teacher_positions (
          is_active,
          positions ( name )
        )
      `
      )
      .eq('is_active', true),
  ]);

  const initialSettings = mapManagementSettingsRow(settingsRes.data);
  const initialMembers = (membersRes.data ?? []).map(mapManagementMemberRow);

  const teacherPresets: TeacherPresetOption[] = (teachersRes.data ?? [])
    .map((row) => {
      const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      const activePositionNames = (row.teacher_positions ?? [])
        .filter((tp) => tp.is_active)
        .map((tp) => {
          const pos = Array.isArray(tp.positions) ? tp.positions[0] : tp.positions;
          return pos?.name ?? null;
        })
        .filter((name): name is string => Boolean(name));

      const eduParts = [row.last_education, row.education_major, row.university].filter(
        (v): v is string => Boolean(v && v.trim())
      );

      return {
        id: row.id,
        name: profile?.name ?? '',
        avatarUrl: profile?.avatar_url ?? null,
        roleHint: activePositionNames[0] ?? 'Guru',
        educationHint: eduParts.length > 0 ? eduParts.join(' ') : '',
        bioHint: row.bio ?? '',
      };
    })
    .filter((item) => item.name.trim().length > 0)
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Profil Manajemen"
        description="Kelola daftar pimpinan sekolah, dewan guru, serta seluruh teks pada halaman publik /profil/manajemen."
        badge="Manajemen Konten"
      >
        <Button asChild variant="outline" size="sm" className="text-xs">
          <Link href="/profil/manajemen" target="_blank" rel="noopener noreferrer">
            <span>Lihat Halaman Publik</span>
            <ExternalLink className="size-3.5" />
          </Link>
        </Button>
      </PageHeader>

      <ManagementProfileClient
        initialSettings={initialSettings}
        initialMembers={initialMembers}
        teacherPresets={teacherPresets}
      />
    </div>
  );
}
