import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

export const TEACHER_ATTENDANCE_PHOTO_BUCKET = 'teacher-attendance-photos';
export const DEFAULT_RETENTION_DAYS = 60; // 2 bulan

const AUTO_PURGE_INTERVAL_MS = 24 * 60 * 60 * 1000; // maks. 1x per 24 jam
const DAY_MS = 24 * 60 * 60 * 1000;

let lastAutoPurgeAt = 0;

export interface PhotoRetentionStats {
  retentionDays: number;
  cutoffIso: string;
  activePhotoCount: number;
  expiredPhotoCount: number;
  purgedPhotoCount: number;
}

export interface PurgePhotosResult {
  deletedCount: number;
  retentionDays: number;
  cutoffIso: string;
}

async function resolveRetentionDays(): Promise<number> {
  const admin = createAdminClient();
  const { data } = await admin
    .from('school_settings')
    .select('attendance_photo_retention_days')
    .limit(1)
    .maybeSingle();
  const value = data?.attendance_photo_retention_days;
  if (typeof value === 'number' && Number.isFinite(value) && value >= 30 && value <= 365) {
    return Math.round(value);
  }
  return DEFAULT_RETENTION_DAYS;
}

/** Statistik penyimpanan foto selfie presensi guru untuk panel Admin/Super Admin. */
export async function getTeacherAttendancePhotoRetentionStats(): Promise<PhotoRetentionStats> {
  const admin = createAdminClient();
  const retentionDays = await resolveRetentionDays();
  const cutoffIso = new Date(Date.now() - retentionDays * DAY_MS).toISOString();

  const [{ count: activeCount }, { count: expiredCount }, { count: purgedCount }] =
    await Promise.all([
      admin
        .from('teacher_attendances')
        .select('id', { count: 'exact', head: true })
        .not('photo_path', 'is', null),
      admin
        .from('teacher_attendances')
        .select('id', { count: 'exact', head: true })
        .not('photo_path', 'is', null)
        .lt('recorded_at', cutoffIso),
      admin
        .from('teacher_attendances')
        .select('id', { count: 'exact', head: true })
        .not('photo_purged_at', 'is', null),
    ]);

  return {
    retentionDays,
    cutoffIso,
    activePhotoCount: activeCount ?? 0,
    expiredPhotoCount: expiredCount ?? 0,
    purgedPhotoCount: purgedCount ?? 0,
  };
}

/**
 * Menghapus file fisik foto absensi guru yang berusia > retentionDays (default 60 hari / 2 bulan)
 * dari Supabase Storage, lalu menandai photo_path = null dan photo_purged_at = now().
 * Catatan jam, status, dan koordinat presensi tetap tersimpan permanen.
 */
export async function purgeExpiredTeacherAttendancePhotos(options?: {
  batchSize?: number;
  triggeredBy?: string;
}): Promise<PurgePhotosResult> {
  const admin = createAdminClient();
  const retentionDays = await resolveRetentionDays();
  const cutoffIso = new Date(Date.now() - retentionDays * DAY_MS).toISOString();
  const batchSize = Math.min(Math.max(options?.batchSize ?? 100, 1), 500);

  const { data: rows, error: queryError } = await admin
    .from('teacher_attendances')
    .select('id, photo_path')
    .not('photo_path', 'is', null)
    .lt('recorded_at', cutoffIso)
    .order('recorded_at', { ascending: true })
    .limit(batchSize);

  if (queryError) {
    throw new Error(`Gagal mencari foto presensi kedaluwarsa: ${queryError.message}`);
  }

  const targets = (rows ?? []).filter(
    (r): r is { id: string; photo_path: string } => Boolean(r.photo_path)
  );

  if (targets.length === 0) {
    return { deletedCount: 0, retentionDays, cutoffIso };
  }

  const paths = targets.map((t) => t.photo_path);
  const { error: storageError } = await admin.storage
    .from(TEACHER_ATTENDANCE_PHOTO_BUCKET)
    .remove(paths);

  if (storageError) {
    throw new Error(`Gagal menghapus file foto dari storage: ${storageError.message}`);
  }

  const ids = targets.map((t) => t.id);
  const purgedAt = new Date().toISOString();
  const { error: updateError } = await admin
    .from('teacher_attendances')
    .update({ photo_path: null, photo_purged_at: purgedAt })
    .in('id', ids);

  if (updateError) {
    throw new Error(`Gagal memperbarui penanda retensi foto: ${updateError.message}`);
  }

  const isUuid =
    typeof options?.triggeredBy === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(options.triggeredBy);

  await admin.from('audit_logs').insert({
    actor_id: isUuid ? options!.triggeredBy! : null,
    action: 'purge_teacher_attendance_photos',
    entity_type: 'teacher_attendances',
    entity_id: null,
    metadata: {
      deleted_count: targets.length,
      retention_days: retentionDays,
      cutoff_iso: cutoffIso,
      trigger: options?.triggeredBy ?? 'auto',
    },
  });

  return { deletedCount: targets.length, retentionDays, cutoffIso };
}

/**
 * Pembersihan oportunistik ringan (maks. 1x / 24 jam per instance server) agar retensi
 * foto tetap berjalan otomatis walaupun tidak memakai cron eksternal.
 */
export async function maybeAutoPurgeTeacherAttendancePhotos(): Promise<void> {
  const now = Date.now();
  if (now - lastAutoPurgeAt < AUTO_PURGE_INTERVAL_MS) return;
  lastAutoPurgeAt = now;
  try {
    await purgeExpiredTeacherAttendancePhotos({ batchSize: 100, triggeredBy: 'auto_daily' });
  } catch (err) {
    console.warn(
      '[TeacherAttendanceCleanup] Auto-purge dilewati:',
      err instanceof Error ? err.message : err
    );
  }
}
