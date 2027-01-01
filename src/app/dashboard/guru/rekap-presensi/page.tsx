import { redirect } from 'next/navigation';
import { ROLE_DASHBOARD_PATH } from '@/constants/auth';
import { getPermissionsForProfile, requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { jakartaMonth, jakartaToday } from '@/lib/date';
import { getTeacherAttendanceRecap, isRecapMonth } from '@/lib/data/teacher-attendance-recap';
import { maybeAutoPurgeTeacherAttendancePhotos } from '@/lib/storage/teacher-attendance-cleanup';
import { PageHeader } from '@/components/common/page-header';
import { RekapPresensiClient } from './_components/rekap-presensi-client';

export const instant = false;

export default async function RekapPresensiGuruPage(props: {
  searchParams: Promise<{ bulan?: string; guru?: string }>;
}) {
  const { profile } = await requireRole(['super_admin', 'admin', 'guru']);
  const permissions = await getPermissionsForProfile(profile.id, profile.role);
  const canView =
    permissions.includes('laporan.lihat_semua') || permissions.includes('presensi.kelola');

  if (!canView) {
    redirect(ROLE_DASHBOARD_PATH[profile.role] || '/login');
  }

  // Picu pembersihan oportunistik foto > 2 bulan (maks. 1x per 24 jam).
  void maybeAutoPurgeTeacherAttendancePhotos();

  const { bulan, guru } = await props.searchParams;
  const month = isRecapMonth(bulan) ? bulan : jakartaMonth();
  const supabase = await createClient();

  const [recap, { data: school }] = await Promise.all([
    getTeacherAttendanceRecap(month),
    supabase
      .from('school_settings')
      .select(
        'school_name, npsn, address, phone, email, logo_url, attendance_location_name, attendance_latitude, attendance_longitude, attendance_radius_meters'
      )
      .limit(1)
      .maybeSingle(),
  ]);

  const locationSummary =
    school && school.attendance_latitude !== null && school.attendance_longitude !== null
      ? `${school.attendance_location_name || school.school_name || 'SDIT Fajar'} (radius ${school.attendance_radius_meters ?? 100} m)`
      : null;

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          title="Rekap Presensi Guru"
          description="Rekap bulanan check-in/check-out, bukti foto selfie, dan jarak lokasi GPS seluruh guru aktif. Akses khusus Super Admin, Admin, dan Kepala Sekolah."
        />
      </div>

      <RekapPresensiClient
        recap={recap}
        initialTeacherId={guru ?? null}
        school={school}
        todayIso={jakartaToday()}
        isAdminOrSuper={profile.role === 'admin' || profile.role === 'super_admin'}
        locationSummary={locationSummary}
      />
    </div>
  );
}
