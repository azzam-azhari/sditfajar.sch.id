import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

type Named = { name: string } | { name: string }[] | null;

/**
 * Murid dan wali murid tidak boleh membaca tabel `profiles` guru (RLS), sehingga join
 * `teachers(profiles(name))` pada jadwal selalu kosong bagi mereka. Slot jadwal sudah diambil
 * dengan hak pengguna (terbatas ke rombelnya); di sini nama dicari hanya untuk `teacher_id`
 * yang muncul di slot itu dan hanya NAMA yang dikembalikan.
 */
export async function withTeacherNames<T extends { teacher_id?: string | null }>(
  slots: T[]
): Promise<(T & { teachers: { profiles: { name: string } | null } | null })[]> {
  const ids = [...new Set(slots.map((s) => s.teacher_id).filter((id): id is string => Boolean(id)))];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data } = await createAdminClient().from('teachers').select('id, profiles(name)').in('id', ids);
    for (const t of (data ?? []) as unknown as { id: string; profiles: Named }[]) {
      const profile = Array.isArray(t.profiles) ? t.profiles[0] : t.profiles;
      if (profile?.name) names.set(t.id, profile.name);
    }
  }
  return slots.map((s) => {
    const name = s.teacher_id ? names.get(s.teacher_id) : undefined;
    return { ...s, teachers: name ? { profiles: { name } } : null };
  });
}
