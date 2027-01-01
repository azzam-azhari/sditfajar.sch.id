'use server';

import { randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';
import {
  dbError,
  invalidIdError,
  revalidateDashboards,
  validationError,
  writeAudit,
} from '@/lib/actions/helpers';
import { jakartaIsoDow, jakartaMonth, jakartaToday } from '@/lib/date';
import { calculateDistanceMeters, formatDistanceMeters } from '@/lib/geolocation';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import {
  TEACHER_ATTENDANCE_PHOTO_BUCKET,
  maybeAutoPurgeTeacherAttendancePhotos,
  purgeExpiredTeacherAttendancePhotos,
  type PurgePhotosResult,
} from '@/lib/storage/teacher-attendance-cleanup';
import { requireRole, requireUser } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import {
  createAdminSignedUrl,
  deleteStorageFile,
  isPathInFolder,
  uploadStorageFile,
} from '@/lib/supabase/storage';
import type { ActionResult } from '@/types/action.types';
import {
  attendanceLocationSettingsSchema,
  teacherAttendanceProofSchema,
  type AttendanceLocationSettingsInput,
} from '@/validations/teacher-attendance.schema';

export interface AttendanceLocationConfig {
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  retentionDays: number;
}

export async function recordTeacherAttendanceWithProofAction(
  formData: FormData
): Promise<ActionResult<{ id: string; distanceMeters: number; status: string }>> {
  const { user } = await requireRole(['guru']);

  if (jakartaIsoDow() > 5) {
    return {
      success: false,
      error: 'Presensi guru hanya dapat dicatat pada hari kerja (Senin–Jumat).',
      code: 'FORBIDDEN',
    };
  }

  if (!(await allowRequest('teacherAttendancePhoto', user.id))) {
    return rateLimitedError(
      'Terlalu banyak percobaan presensi. Silakan coba lagi beberapa saat lagi.'
    );
  }

  const parsed = teacherAttendanceProofSchema.safeParse({
    session: String(formData.get('session') ?? ''),
    latitude: formData.get('latitude'),
    longitude: formData.get('longitude'),
    accuracy: formData.get('accuracy'),
    note: String(formData.get('note') ?? ''),
  });
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const photo = formData.get('photo');
  if (!(photo instanceof File) || photo.size === 0) {
    return {
      success: false,
      error: 'Foto selfie wajib diambil langsung dari kamera sebelum mengirim presensi.',
      fieldErrors: { photo: ['Foto selfie wajib diambil.'] },
      code: 'VALIDATION_ERROR',
    };
  }

  const supabase = await createClient();
  const [{ data: teacher }, { data: school }] = await Promise.all([
    supabase
      .from('teachers')
      .select('id')
      .eq('profile_id', user.id)
      .eq('is_active', true)
      .maybeSingle(),
    supabase
      .from('school_settings')
      .select(
        'school_name, attendance_location_name, attendance_latitude, attendance_longitude, attendance_radius_meters'
      )
      .limit(1)
      .maybeSingle(),
  ]);

  if (!teacher) {
    return { success: false, error: 'Profil guru tidak ditemukan.', code: 'FORBIDDEN' };
  }

  if (
    !school ||
    school.attendance_latitude === null ||
    school.attendance_longitude === null
  ) {
    return {
      success: false,
      error: 'Lokasi absensi sekolah belum diatur oleh Admin. Hubungi Admin Sekolah.',
      code: 'VALIDATION_ERROR',
    };
  }

  const locationName = school.attendance_location_name || school.school_name || 'SDIT Fajar';
  const radiusMeters = school.attendance_radius_meters || 100;
  const distanceMeters = calculateDistanceMeters(
    parsed.data.latitude,
    parsed.data.longitude,
    school.attendance_latitude,
    school.attendance_longitude
  );

  if (distanceMeters > radiusMeters) {
    return {
      success: false,
      error: `Lokasi Anda berjarak ${formatDistanceMeters(distanceMeters)} dari ${locationName} (batas maksimal ${radiusMeters} m). Pastikan Anda berada di area sekolah.`,
      code: 'FORBIDDEN',
    };
  }

  // Cek duplikat / prasyarat check-out lebih dulu agar tidak membuang ruang upload storage.
  const today = jakartaToday();
  const { data: todayRows } = await supabase
    .from('teacher_attendances')
    .select('session')
    .eq('teacher_id', teacher.id)
    .eq('attendance_date', today);

  const hasCheckIn = (todayRows ?? []).some((r) => r.session === 'check_in');
  const hasCheckOut = (todayRows ?? []).some((r) => r.session === 'check_out');

  if (parsed.data.session === 'check_in' && hasCheckIn) {
    return {
      success: false,
      error: 'Anda sudah check-in hari ini.',
      code: 'DUPLICATE_ENTRY',
    };
  }
  if (parsed.data.session === 'check_out') {
    if (!hasCheckIn) {
      return {
        success: false,
        error: 'Lakukan check-in terlebih dahulu sebelum check-out.',
        code: 'VALIDATION_ERROR',
      };
    }
    if (hasCheckOut) {
      return {
        success: false,
        error: 'Anda sudah check-out hari ini.',
        code: 'DUPLICATE_ENTRY',
      };
    }
  }

  const extMatch = /\.(jpe?g|png|webp)$/i.exec(photo.name);
  const ext = extMatch ? extMatch[0].toLowerCase() : '.jpg';
  const uploadPath = `${teacher.id}/${jakartaMonth()}/${randomUUID()}-${parsed.data.session}${ext}`;

  let storedPath: string;
  try {
    const uploaded = await uploadStorageFile(
      TEACHER_ATTENDANCE_PHOTO_BUCKET,
      uploadPath,
      await photo.arrayBuffer(),
      photo.name || `selfie-${parsed.data.session}${ext}`,
      photo.type || 'image/jpeg',
      photo.size
    );
    storedPath = uploaded.path;
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Gagal mengunggah foto selfie presensi.',
      code: 'STORAGE_ERROR',
    };
  }

  const { data, error } = await supabase
    .from('teacher_attendances')
    .insert({
      teacher_id: teacher.id,
      attendance_date: today,
      session: parsed.data.session,
      recorded_by: user.id,
      notes: parsed.data.note,
      photo_path: storedPath,
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
      location_accuracy_m: parsed.data.accuracy ?? null,
      distance_meters: distanceMeters,
      location_name: locationName,
    })
    .select('id, status')
    .single();

  if (error || !data) {
    await deleteStorageFile(TEACHER_ATTENDANCE_PHOTO_BUCKET, storedPath).catch(() => {});
    if (error?.code === '23505') {
      return {
        success: false,
        error:
          parsed.data.session === 'check_in'
            ? 'Anda sudah check-in hari ini.'
            : 'Anda sudah check-out hari ini.',
        code: 'DUPLICATE_ENTRY',
      };
    }
    return dbError(error, 'Presensi tidak dapat dicatat.');
  }

  await writeAudit(`teacher_${parsed.data.session}`, 'teacher_attendances', data.id, {
    session: parsed.data.session,
    status: data.status,
    distance_meters: distanceMeters,
    location_name: locationName,
  });

  // Jalankan pembersihan oportunistik foto > 2 bulan secara ringan di latar belakang.
  void maybeAutoPurgeTeacherAttendancePhotos();

  revalidatePath('/dashboard/guru/presensi');
  revalidatePath('/dashboard/guru/rekap-presensi');
  revalidateDashboards();

  const message =
    parsed.data.session === 'check_out'
      ? `Check-out berhasil (${formatDistanceMeters(distanceMeters)} dari ${locationName}).`
      : data.status === 'late'
        ? `Check-in terlambat berhasil dicatat (${formatDistanceMeters(distanceMeters)} dari ${locationName}).`
        : `Check-in tepat waktu berhasil (${formatDistanceMeters(distanceMeters)} dari ${locationName}).`;

  return {
    success: true,
    data: { id: data.id, distanceMeters, status: data.status },
    message,
  };
}

export async function updateAttendanceLocationSettingsAction(
  input: AttendanceLocationSettingsInput
): Promise<ActionResult<AttendanceLocationConfig>> {
  const { user } = await requireRole(['super_admin', 'admin']);

  if (!(await allowRequest('attendanceLocationWrite', user.id))) {
    return rateLimitedError(
      'Terlalu banyak perubahan lokasi absensi. Silakan coba lagi beberapa saat lagi.'
    );
  }

  const parsed = attendanceLocationSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from('school_settings')
    .select('id')
    .limit(1)
    .maybeSingle();

  let rowId: string;
  if (existing?.id) {
    const { data, error } = await supabase
      .from('school_settings')
      .update(parsed.data)
      .eq('id', existing.id)
      .select('id')
      .single();
    if (error || !data) {
      return dbError(error, 'Gagal menyimpan lokasi absensi sekolah.');
    }
    rowId = data.id;
  } else {
    const { data, error } = await supabase
      .from('school_settings')
      .insert({
        school_name: parsed.data.attendance_location_name,
        ...parsed.data,
      })
      .select('id')
      .single();
    if (error || !data) {
      return dbError(error, 'Gagal menyimpan lokasi absensi sekolah.');
    }
    rowId = data.id;
  }

  await writeAudit('update_attendance_location', 'school_settings', rowId, {
    name: parsed.data.attendance_location_name,
    latitude: parsed.data.attendance_latitude,
    longitude: parsed.data.attendance_longitude,
    radius_meters: parsed.data.attendance_radius_meters,
    retention_days: parsed.data.attendance_photo_retention_days,
  });

  revalidatePath('/dashboard/guru/presensi');
  revalidatePath('/dashboard/guru/rekap-presensi');
  revalidatePath('/dashboard/settings');

  return {
    success: true,
    data: {
      name: parsed.data.attendance_location_name,
      latitude: parsed.data.attendance_latitude,
      longitude: parsed.data.attendance_longitude,
      radiusMeters: parsed.data.attendance_radius_meters,
      retentionDays: parsed.data.attendance_photo_retention_days,
    },
    message: 'Lokasi absensi guru berhasil disimpan.',
  };
}

export async function purgeExpiredTeacherAttendancePhotosAction(): Promise<
  ActionResult<PurgePhotosResult>
> {
  const { user } = await requireRole(['super_admin', 'admin']);

  try {
    const result = await purgeExpiredTeacherAttendancePhotos({
      batchSize: 200,
      triggeredBy: user.id,
    });
    revalidatePath('/dashboard/guru/presensi');
    revalidatePath('/dashboard/guru/rekap-presensi');
    return {
      success: true,
      data: result,
      message:
        result.deletedCount > 0
          ? `${result.deletedCount} foto absensi (> ${result.retentionDays} hari) berhasil dihapus dari storage.`
          : `Tidak ada foto absensi berusia lebih dari ${result.retentionDays} hari untuk dihapus.`,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Gagal membersihkan foto absensi guru.',
      code: 'STORAGE_ERROR',
    };
  }
}

export async function getTeacherAttendancePhotoUrlAction(
  attendanceId: string
): Promise<ActionResult<{ url: string }>> {
  await requireUser();

  const idErr = invalidIdError(attendanceId);
  if (idErr) return idErr;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('teacher_attendances')
    .select('id, teacher_id, photo_path, photo_purged_at')
    .eq('id', attendanceId)
    .maybeSingle();

  if (error) {
    return dbError(error, 'Gagal memuat foto presensi guru.');
  }
  if (!data) {
    return {
      success: false,
      error: 'Data presensi tidak ditemukan atau Anda tidak memiliki akses.',
      code: 'NOT_FOUND',
    };
  }
  if (data.photo_purged_at) {
    return {
      success: false,
      error: 'Foto presensi sudah dihapus otomatis setelah melewati batas retensi 2 bulan.',
      code: 'NOT_FOUND',
    };
  }
  if (!data.photo_path || !isPathInFolder(data.photo_path, data.teacher_id)) {
    return {
      success: false,
      error: 'Foto presensi tidak tersedia pada catatan ini.',
      code: 'NOT_FOUND',
    };
  }

  try {
    const url = await createAdminSignedUrl(TEACHER_ATTENDANCE_PHOTO_BUCKET, data.photo_path, 300);
    return { success: true, data: { url } };
  } catch {
    return {
      success: false,
      error: 'Gagal membuat tautan pratinjau foto presensi.',
      code: 'STORAGE_ERROR',
    };
  }
}
