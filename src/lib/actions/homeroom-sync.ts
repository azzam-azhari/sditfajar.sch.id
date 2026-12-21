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

/**
 * Error bila guru sudah menjadi wali rombel lain pada tahun ajaran yang sama
 * (aturan 1 rombel per tahun ajaran; juga dijaga index uq_classrooms_homeroom_per_year).
 */
export async function findHomeroomConflict(
  teacherId: string,
  academicYearId: string,
  exceptClassroomId: string
): Promise<ActionError | null> {
  const { data, error } = await createAdminClient()
    .from('classrooms')
    .select('name, academic_years ( name )')
    .eq('homeroom_teacher_id', teacherId)
    .eq('academic_year_id', academicYearId)
    .neq('id', exceptClassroomId)
    .limit(1)
    .maybeSingle();
  if (error) return dbError(error, 'Gagal memeriksa rombel wali kelas.');
  if (!data) return null;
  const year = Array.isArray(data.academic_years) ? data.academic_years[0] : data.academic_years;
  return {
    success: false,
    error: `Guru ini sudah menjadi wali kelas ${data.name}${year?.name ? ` (${year.name})` : ''}. Satu guru hanya boleh menjadi wali 1 rombel per tahun ajaran; nonaktifkan dulu jabatan Wali Kelas rombel tersebut.`,
    code: 'VALIDATION_ERROR',
  };
}

export interface SetClassroomHomeroomOptions {
  transferFromExisting?: boolean;
}

/**
 * Lepaskan wali kelas dari rombel lain pada tahun ajaran yang sama (dan nonaktifkan
 * jabatan wali_kelas terkait). Harus dijalankan sebelum menetapkan guru ke rombel target
 * agar tidak melanggar index unik uq_classrooms_homeroom_per_year.
 */
export async function releaseHomeroomConflicts(
  teacherId: string,
  academicYearId: string,
  exceptClassroomId: string
): Promise<{ released: { id: string; name: string }[]; error: ActionError | null }> {
  const admin = createAdminClient();
  const { data: conflicts, error: queryError } = await admin
    .from('classrooms')
    .select('id, name')
    .eq('homeroom_teacher_id', teacherId)
    .eq('academic_year_id', academicYearId)
    .neq('id', exceptClassroomId);
  if (queryError) {
    return { released: [], error: dbError(queryError, 'Gagal memeriksa rombel wali kelas.') };
  }
  if (!conflicts?.length) {
    return { released: [], error: null };
  }

  const positionId = await getHomeroomPositionId();
  if (typeof positionId !== 'string') {
    return { released: [], error: positionId };
  }

  const conflictIds = conflicts.map((c) => c.id);
  const { error: releaseError } = await admin
    .from('classrooms')
    .update({ homeroom_teacher_id: null })
    .in('id', conflictIds)
    .eq('homeroom_teacher_id', teacherId);
  if (releaseError) {
    return { released: [], error: dbError(releaseError, 'Gagal melepas wali kelas dari rombel lama.') };
  }

  const { error: deactivateError } = await admin
    .from('teacher_positions')
    .update({ is_active: false })
    .eq('position_id', positionId)
    .eq('teacher_id', teacherId)
    .in('classroom_id', conflictIds)
    .eq('is_active', true);
  if (deactivateError) {
    return {
      released: [],
      error: dbError(deactivateError, 'Gagal menonaktifkan jabatan wali kelas rombel lama.'),
    };
  }

  return { released: conflicts, error: null };
}

/** Tetapkan (atau kosongkan) wali kelas rombel, lalu samakan jabatan wali_kelas para guru. */
export async function setClassroomHomeroom(
  classroomId: string,
  teacherId: string | null,
  options?: SetClassroomHomeroomOptions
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

  // Satu guru maksimal wali 1 rombel per tahun ajaran.
  if (teacherId) {
    if (options?.transferFromExisting) {
      const { error: releaseError } = await releaseHomeroomConflicts(
        teacherId,
        classroom.academic_year_id,
        classroomId
      );
      if (releaseError) return releaseError;
    } else {
      const conflict = await findHomeroomConflict(teacherId, classroom.academic_year_id, classroomId);
      if (conflict) return conflict;
    }
  }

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
