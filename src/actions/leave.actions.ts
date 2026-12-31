'use server';

import { randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { createAdminSignedUrl, deleteStorageFile, isPathInFolder, uploadStorageFile } from '@/lib/supabase/storage';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import { dbError, validationError, writeAudit, invalidIdError } from '@/lib/actions/helpers';
import type { ActionError, ActionResult } from '@/types/action.types';
import {
  leaveRequestSchema,
  reviewLeaveSchema,
  type LeaveRequestInput,
  type ReviewLeaveInput,
} from '@/validations/leave.schema';

const BUCKET = 'leave-files';

/** Halaman yang menampilkan data perizinan (statistik presensi ikut terpengaruh). */
function revalidateLeave() {
  revalidatePath('/dashboard/guru/perizinan');
  revalidatePath('/dashboard/guru/presensi');
}

async function requireTeacher(): Promise<{ userId: string; teacherId: string } | ActionError> {
  const { user } = await requireRole(['guru']);
  const supabase = await createClient();
  const { data } = await supabase
    .from('teachers')
    .select('id')
    .eq('profile_id', user.id)
    .eq('is_active', true)
    .maybeSingle();
  if (!data) return { success: false, error: 'Profil guru tidak ditemukan.', code: 'FORBIDDEN' };
  return { userId: user.id, teacherId: data.id };
}

export async function createLeaveRequestAction(
  input: LeaveRequestInput,
  file: File | null
): Promise<ActionResult<{ id: string; autoApproved: boolean }>> {
  const teacher = await requireTeacher();
  if ('success' in teacher) return teacher;
  if (!(await allowRequest('leaveRequest', teacher.userId))) {
    return rateLimitedError('Terlalu banyak pengajuan perizinan. Silakan coba lagi dalam 1 jam.');
  }

  const parsed = leaveRequestSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);
  if (parsed.data.substitute_teacher_id === teacher.teacherId) {
    return validationError({ substitute_teacher_id: ['Guru pengganti tidak boleh diri sendiri.'] });
  }
  if (!file || file.size === 0) {
    return validationError({ attachment: ['Lampiran / bukti wajib diunggah.'] });
  }

  const supabase = await createClient();
  const { data: substitute } = await supabase
    .from('teachers')
    .select('id')
    .eq('id', parsed.data.substitute_teacher_id)
    .eq('is_active', true)
    .maybeSingle();
  if (!substitute) return validationError({ substitute_teacher_id: ['Guru pengganti tidak ditemukan atau tidak aktif.'] });

  // Cek awal agar lampiran tidak terunggah sia-sia; trigger (migrasi 016) tetap penjaga akhirnya.
  const { data: overlapping } = await supabase
    .from('teacher_leave_requests')
    .select('id')
    .eq('teacher_id', teacher.teacherId)
    .in('status', ['pending', 'approved'])
    .lte('start_date', parsed.data.end_date)
    .gte('end_date', parsed.data.start_date)
    .limit(1);
  if (overlapping?.length) {
    return validationError({ start_date: ['Sudah ada pengajuan perizinan pada rentang tanggal tersebut.'] });
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  let path: string;
  try {
    const uploaded = await uploadStorageFile(
      BUCKET,
      `${teacher.teacherId}/${randomUUID()}-${safeName}`,
      await file.arrayBuffer(),
      file.name,
      file.type,
      file.size
    );
    path = uploaded.path;
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Gagal mengunggah lampiran.', code: 'STORAGE_ERROR' };
  }

  // Status & pemilik ditentukan trigger enforce_teacher_leave_integrity (migrasi 014).
  const { data, error } = await supabase
    .from('teacher_leave_requests')
    .insert({ ...parsed.data, teacher_id: teacher.teacherId, attachment_path: path })
    .select('id, status')
    .single();

  if (error || !data) {
    await deleteStorageFile(BUCKET, path).catch(() => undefined);
    return dbError(error, 'Gagal menyimpan pengajuan perizinan.');
  }

  const autoApproved = data.status === 'approved';
  await writeAudit('create_leave_request', 'teacher_leave_requests', data.id, {
    category: parsed.data.category,
    start_date: parsed.data.start_date,
    end_date: parsed.data.end_date,
    auto_approved: autoApproved,
  });
  revalidateLeave();
  return {
    success: true,
    data: { id: data.id, autoApproved },
    message: autoApproved ? 'Perizinan tersimpan dan langsung disetujui.' : 'Pengajuan perizinan terkirim. Menunggu persetujuan kepala sekolah.',
  };
}

export async function reviewLeaveRequestAction(input: ReviewLeaveInput): Promise<ActionResult<void>> {
  await requireRole(['guru']);
  const parsed = reviewLeaveSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error.flatten().fieldErrors);

  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc('has_permission', { perm: 'perizinan.setujui' });
  if (allowed !== true) {
    return { success: false, error: 'Anda tidak memiliki akses untuk memproses perizinan.', code: 'FORBIDDEN' };
  }

  const { data, error } = await supabase
    .from('teacher_leave_requests')
    .update({ status: parsed.data.decision, review_note: parsed.data.note || null })
    .eq('id', parsed.data.id)
    .eq('status', 'pending')
    .select('id');
  if (error) return dbError(error, 'Gagal memproses perizinan.');
  if (!data?.length) return { success: false, error: 'Pengajuan tidak ditemukan atau sudah diproses.', code: 'NOT_FOUND' };

  await writeAudit(`${parsed.data.decision === 'approved' ? 'approve' : 'reject'}_leave_request`, 'teacher_leave_requests', parsed.data.id, {
    note: parsed.data.note || null,
  });
  revalidateLeave();
  return { success: true, data: undefined, message: parsed.data.decision === 'approved' ? 'Perizinan disetujui.' : 'Perizinan ditolak.' };
}

export async function cancelLeaveRequestAction(id: string): Promise<ActionResult<void>> {
  const teacher = await requireTeacher();
  if ('success' in teacher) return teacher;
  const invalidId = invalidIdError(id);
  if (invalidId) return invalidId;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('teacher_leave_requests')
    .update({ status: 'cancelled' })
    .eq('id', id)
    .eq('teacher_id', teacher.teacherId)
    .eq('status', 'pending')
    .select('id');
  if (error) return dbError(error, 'Gagal membatalkan pengajuan.');
  if (!data?.length) return { success: false, error: 'Pengajuan tidak ditemukan atau sudah diproses.', code: 'NOT_FOUND' };

  await writeAudit('cancel_leave_request', 'teacher_leave_requests', id, {});
  revalidateLeave();
  return { success: true, data: undefined, message: 'Pengajuan perizinan dibatalkan.' };
}

/** Akses dibuktikan dengan membaca baris lewat client ber-RLS (pemilik atau penyetuju). */
export async function getLeaveAttachmentUrlAction(id: string): Promise<ActionResult<{ url: string }>> {
  await requireRole(['guru']);
  const invalidId = invalidIdError(id);
  if (invalidId) return invalidId;
  const supabase = await createClient();
  const { data } = await supabase.from('teacher_leave_requests').select('attachment_path, teacher_id').eq('id', id).maybeSingle();
  if (!data?.attachment_path || !data.teacher_id || !isPathInFolder(data.attachment_path, data.teacher_id)) {
    return { success: false, error: 'Lampiran tidak ditemukan atau Anda tidak memiliki akses.', code: 'NOT_FOUND' };
  }
  try {
    const url = await createAdminSignedUrl(BUCKET, data.attachment_path, 300);
    return { success: true, data: { url } };
  } catch {
    return { success: false, error: 'Lampiran tidak dapat dibuka saat ini.', code: 'STORAGE_ERROR' };
  }
}
