import { NextRequest, NextResponse } from 'next/server';
import { purgeExpiredTeacherAttendancePhotos } from '@/lib/storage/teacher-attendance-cleanup';

/**
 * Cron harian (Vercel Cron pukul 02.00 WIB / 19.00 UTC) untuk menghapus foto selfie
 * absensi guru yang berusia lebih dari batas retensi (default 60 hari / 2 bulan).
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await purgeExpiredTeacherAttendancePhotos({
      batchSize: 200,
      triggeredBy: 'vercel_cron',
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error('[Cron] Gagal membersihkan foto absensi guru:', err);
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal membersihkan foto absensi guru.',
      },
      { status: 500 }
    );
  }
}
