import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { normalizeIdCardConfig } from '@/lib/id-card-config';
import type { IdCardSchoolData, IdCardStudentData } from '@/lib/id-card-renderer';
import { IdCardStudioClient } from './_components/id-card-studio-client';

export const instant = false;

interface StudentQueryRow {
  id: string;
  nis: string;
  nisn: string | null;
  gender: string | null;
  birth_date: string | null;
  qr_token: string;
  profiles:
    | { name: string | null; avatar_url: string | null }
    | { name: string | null; avatar_url: string | null }[]
    | null;
  class_students:
    | Array<{
        classroom_id: string | null;
        status: string | null;
        left_at: string | null;
        classrooms: { id: string; name: string } | { id: string; name: string }[] | null;
      }>
    | null;
}

export default async function AdminIdCardSiswaPage() {
  await requireRole(['super_admin', 'admin']);
  const supabase = await createClient();

  const [{ data: settings }, { data: activeYear }] = await Promise.all([
    supabase
      .from('school_settings')
      .select('school_name, npsn, address, phone, whatsapp, email, logo_url, id_card_config')
      .limit(1)
      .maybeSingle(),
    supabase
      .from('academic_years')
      .select('id, name')
      .eq('is_active', true)
      .limit(1)
      .maybeSingle(),
  ]);

  let classroomsQuery = supabase
    .from('classrooms')
    .select('id, name')
    .eq('is_active', true)
    .order('name', { ascending: true });
  if (activeYear?.id) {
    classroomsQuery = classroomsQuery.eq('academic_year_id', activeYear.id);
  }

  const [{ data: classrooms }, { data: studentsRaw }] = await Promise.all([
    classroomsQuery,
    supabase
      .from('students')
      .select(
        `id, nis, nisn, gender, birth_date, qr_token,
         profiles ( name, avatar_url ),
         class_students ( classroom_id, status, left_at, classrooms ( id, name ) )`
      )
      .eq('is_active', true)
      .order('nis', { ascending: true }),
  ]);

  const school: IdCardSchoolData = {
    schoolName: settings?.school_name || 'SDIT Fajar',
    npsn: settings?.npsn ?? null,
    address: settings?.address ?? null,
    phone: settings?.phone ?? null,
    whatsapp: settings?.whatsapp ?? null,
    email: settings?.email ?? null,
    logoUrl: settings?.logo_url ?? null,
  };

  const initialConfig = normalizeIdCardConfig(settings?.id_card_config);

  const students: Array<IdCardStudentData & { classroomId: string | null }> = (
    (studentsRaw ?? []) as unknown as StudentQueryRow[]
  ).map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    const activeMembership =
      (row.class_students ?? []).find((cs) => cs.status === 'active' && !cs.left_at) ??
      row.class_students?.[0];
    const classroom = activeMembership
      ? Array.isArray(activeMembership.classrooms)
        ? activeMembership.classrooms[0]
        : activeMembership.classrooms
      : null;
    return {
      id: row.id,
      name: profile?.name ?? 'Siswa',
      nis: row.nis,
      nisn: row.nisn,
      gender: row.gender,
      birthDate: row.birth_date,
      avatarUrl: profile?.avatar_url ?? null,
      qrToken: row.qr_token,
      classroomId: classroom?.id ?? activeMembership?.classroom_id ?? null,
      classroomName: classroom?.name ?? null,
    };
  });

  students.sort((a, b) => a.name.localeCompare(b.name, 'id'));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            ID Card Siswa & QR Code Absensi
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Atur desain kartu pelajar 3D interaktif, kelola opsi QR Code atau logo sekolah, lalu unduh QR Code saja, sisi depan per siswa, dan 1 desain belakang seragam.
          </p>
        </div>
      </div>

      <IdCardStudioClient
        school={school}
        initialConfig={initialConfig}
        activeAcademicYear={activeYear?.name ?? ''}
        classrooms={(classrooms ?? []).map((c) => ({ id: c.id, name: c.name }))}
        initialStudents={students}
      />
    </div>
  );
}
