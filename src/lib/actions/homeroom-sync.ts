import 'server-only';
import { HOMEROOM_POSITION_CODE } from '@/constants/permissions';
import { dbError } from '@/lib/actions/helpers';
import { createAdminClient } from '@/lib/supabase/admin';
import type { ActionError } from '@/types/action.types';

/**
 * Sinkron wali kelas antara rombel dan jabatan guru.
 * Sumber kebenaran: classrooms.homeroom_teacher_id (1 rombel = 1 wali kelas).
 * Cerminnya: teacher_positions jabatan wali_kelas dengan classroom_id rombel tsb.
 * Dipanggil hanya setelah pemanggil lolos pemeriksaan hak akses (memakai admin client).
 */

async function getHomeroomPositionId(): Promise<string | ActionError> {
  const { data, error } = await createAdminClient()
    .from('positions')
    .select('id')
    .eq('code', HOMEROOM_POSITION_CODE)
    .maybeSingle();
  if (error) return dbError(error, 'Gagal memuat jabatan Wali Kelas.');
  if (!data) return { success: false, error: 'Jabatan Wali Kelas belum tersedia.', code: 'NOT_FOUND' };
  return data.id;
}

/** Tetapkan (atau kosongkan) wali kelas rombel, lalu samakan jabatan wali_kelas para guru. */
export async function setClassroomHomeroom(
  classroomId: string,
  teacherId: string | null
): Promise<ActionError | null> {
  const admin = createAdminClient();
  const positionId = await getHomeroomPositionId();
  if (typeof positionId !== 'string') return positionId;

  const { data: classroom, error: classroomError } = await admin
    .from('classrooms')
    .select('id, academic_year_id')
    .eq('id', classroomId)
    .maybeSingle();
  if (classroomError) return dbError(classroomError, 'Gagal memuat rombel.');
  if (!classroom) return { success: false, error: 'Rombel tidak ditemukan.', code: 'NOT_FOUND' };

  const { error: updateError } = await admin
    .from('classrooms')
    .update({ homeroom_teacher_id: teacherId })
    .eq('id', classroomId);
  if (updateError) return dbError(updateError, 'Gagal memperbarui wali kelas rombel.');

  // Wali kelas lain untuk rombel ini dinonaktifkan.
  let others = admin
    .from('teacher_positions')
    .update({ is_active: false })
    .eq('position_id', positionId)
    .eq('classroom_id', classroomId)
    .eq('is_active', true);
  if (teacherId) others = others.neq('teacher_id', teacherId);
  const { error: othersError } = await others;
  if (othersError) return dbError(othersError, 'Gagal menonaktifkan wali kelas sebelumnya.');

  if (!teacherId) return null;

  const { data: existing, error: existingError } = await admin
    .from('teacher_positions')
    .select('id')
    .eq('teacher_id', teacherId)
    .eq('position_id', positionId)
    .eq('classroom_id', classroomId)
    .order('is_active', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existingError) return dbError(existingError, 'Gagal memeriksa jabatan wali kelas.');

  const { error: upsertError } = existing
    ? await admin
        .from('teacher_positions')
        .update({ is_active: true, academic_year_id: classroom.academic_year_id })
        .eq('id', existing.id)
    : await admin.from('teacher_positions').insert({
        teacher_id: teacherId,
        position_id: positionId,
        classroom_id: classroomId,
        academic_year_id: classroom.academic_year_id,
        is_active: true,
      });
  if (upsertError) return dbError(upsertError, 'Gagal menetapkan jabatan wali kelas.');
  return null;
}

/** Kosongkan wali kelas rombel bila masih dipegang guru ini (jabatan wali kelasnya dinonaktifkan). */
export async function releaseClassroomHomeroom(classroomId: string, teacherId: string): Promise<ActionError | null> {
  const { error } = await createAdminClient()
    .from('classrooms')
    .update({ homeroom_teacher_id: null })
    .eq('id', classroomId)
    .eq('homeroom_teacher_id', teacherId);
  return error ? dbError(error, 'Gagal mengosongkan wali kelas rombel.') : null;
}
