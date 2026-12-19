import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getActiveSemester } from '@/lib/data/reference';
import { getPermissionsForProfile } from '@/lib/supabase/auth-helpers';
import type { Permission } from '@/constants/permissions';
import type { Profile } from '@/types/auth.types';

/**
 * Bundel data profil & relasi terhubung untuk halaman /dashboard/profil.
 * Semua data pokok & relasi diambil melalui client ber-RLS terlebih dahulu.
 * Lookup lintas-profil (nama/avatar Wali Kelas, Guru Tahsin, atau ringkasan kontak
 * Wali Murid bagi anaknya) dilakukan secara sempit via admin client hanya untuk ID
 * yang sudah terotorisasi oleh RLS — mengikuti pola src/lib/data/teacher-names.ts.
 */

type Maybe<T> = T | T[] | null | undefined;
function one<T>(value: Maybe<T>): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export interface PersonSummary {
  name: string;
  avatar_url: string | null;
}

export interface SchoolSummary {
  school_name: string;
  npsn: string | null;
  logo_url: string | null;
  address: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
}

export interface AdminProfileBundle {
  role: 'super_admin' | 'admin';
  profile: Profile;
  school: SchoolSummary | null;
  activePeriod: {
    academicYearName: string;
    semesterName: string | null;
  } | null;
  stats: {
    teachers: number;
    students: number;
    parents: number;
    classrooms: number;
  };
  permissions: Permission[];
  recentAudits: {
    id: string;
    action: string;
    entity_type: string;
    created_at: string;
  }[];
}

export interface TeacherPersonalData {
  nik: string | null;
  birth_place: string | null;
  birth_date: string | null;
  religion: string | null;
  marital_status: string | null;
  blood_type: string | null;
  ktp_address: string | null;
  domicile_address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_relation: string | null;
  emergency_contact_phone: string | null;
}

export interface TeacherPositionRelation {
  id: string;
  positionName: string;
  positionCode: string;
  category: string;
  classroomName: string | null;
  academicYearName: string | null;
  permissions: string[];
}

export interface TeacherHomeroomRelation {
  id: string;
  name: string;
  academicYearName: string | null;
  studentCount: number;
}

export interface TeacherTeachingRelation {
  id: string;
  subjectName: string;
  subjectCode: string | null;
  classroomName: string;
}

export interface TeacherProfileBundle {
  role: 'guru';
  profile: Profile;
  teacher: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    title_prefix: string | null;
    title_suffix: string | null;
    gender: string | null;
    nuptk: string;
    status: string;
    employment_type: string | null;
    niy: string | null;
    join_date: string | null;
    last_education: string | null;
    education_major: string | null;
    university: string | null;
    specialization: string | null;
    is_certified: boolean;
    nrg: string | null;
    bio: string | null;
    is_active: boolean;
  } | null;
  personal: TeacherPersonalData | null;
  positions: TeacherPositionRelation[];
  permissions: Permission[];
  homerooms: TeacherHomeroomRelation[];
  teachingAssignments: TeacherTeachingRelation[];
  activeSemesterName: string | null;
  tahsinStudentCount: number;
}

export interface ParentPersonalData {
  nik: string | null;
  birth_place: string | null;
  birth_date: string | null;
  religion: string | null;
  last_education: string | null;
  monthly_income: string | null;
  alternate_phone: string | null;
  ktp_address: string | null;
  domicile_address: string | null;
}

export interface ParentChildRelation {
  studentId: string;
  name: string;
  avatar_url: string | null;
  nis: string;
  nisn: string | null;
  nickname: string | null;
  gender: string | null;
  status: string;
  is_active: boolean;
  relationship: string;
  is_primary: boolean;
  classroomName: string | null;
  academicYearName: string | null;
  homeroomTeacher: PersonSummary | null;
  tahsinTeacher: PersonSummary | null;
}

export interface ParentProfileBundle {
  role: 'wali_murid';
  profile: Profile;
  parent: {
    id: string;
    gender: string | null;
    occupation: string | null;
    workplace: string | null;
    address: string | null;
  } | null;
  personal: ParentPersonalData | null;
  children: ParentChildRelation[];
}

export interface StudentPersonalData {
  nik: string | null;
  kk_number: string | null;
  birth_certificate_number: string | null;
  religion: string | null;
  citizenship: string | null;
  child_number: number | null;
  total_siblings: number | null;
  living_with: string | null;
  transportation: string | null;
  kk_address: string | null;
  domicile_address: string | null;
  blood_type: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  medical_history: string | null;
  special_needs: string | null;
}

export interface StudentParentRelation {
  parentId: string;
  relationship: string;
  isPrimary: boolean;
  name: string;
  avatarUrl: string | null;
  phone: string | null;
  occupation: string | null;
}

export interface StudentProfileBundle {
  role: 'murid';
  profile: Profile;
  student: {
    id: string;
    nis: string;
    nisn: string | null;
    nickname: string | null;
    gender: string | null;
    birth_place: string | null;
    birth_date: string | null;
    address: string | null;
    status: string;
    enrollment_date: string | null;
    previous_school: string | null;
    has_kip: boolean;
    kip_number: string | null;
    hobby: string | null;
    is_active: boolean;
  } | null;
  personal: StudentPersonalData | null;
  classroom: {
    id: string;
    name: string;
    academicYearName: string | null;
    homeroomTeacher: PersonSummary | null;
  } | null;
  tahsinTeacher: PersonSummary | null;
  parents: StudentParentRelation[];
}

export type UserProfileBundle =
  | AdminProfileBundle
  | TeacherProfileBundle
  | ParentProfileBundle
  | StudentProfileBundle;

/** Lookup nama & avatar guru berdasarkan daftar teacher_id (aman, hanya 2 kolom publik tampilan). */
async function lookupTeacherSummaries(teacherIds: string[]): Promise<Map<string, PersonSummary>> {
  const uniqueIds = [...new Set(teacherIds.filter(Boolean))];
  const map = new Map<string, PersonSummary>();
  if (uniqueIds.length === 0) return map;

  const admin = createAdminClient();
  const { data } = await admin
    .from('teachers')
    .select('id, profiles(name, avatar_url)')
    .in('id', uniqueIds);

  for (const row of (data ?? []) as unknown as {
    id: string;
    profiles: Maybe<{ name: string; avatar_url: string | null }>;
  }[]) {
    const p = one(row.profiles);
    if (p?.name) {
      map.set(row.id, { name: p.name, avatar_url: p.avatar_url ?? null });
    }
  }
  return map;
}

/** Lookup guru pembimbing Tahsin aktif per student_id (RLS tahsin_students hanya untuk guru/koordinator). */
async function lookupActiveTahsinTeachers(studentIds: string[]): Promise<Map<string, PersonSummary>> {
  const uniqueIds = [...new Set(studentIds.filter(Boolean))];
  const map = new Map<string, PersonSummary>();
  if (uniqueIds.length === 0) return map;

  const admin = createAdminClient();
  const { data } = await admin
    .from('tahsin_students')
    .select('student_id, teacher_id, teachers(profiles(name, avatar_url))')
    .in('student_id', uniqueIds)
    .eq('is_active', true);

  for (const row of (data ?? []) as unknown as {
    student_id: string;
    teacher_id: string;
    teachers: Maybe<{ profiles: Maybe<{ name: string; avatar_url: string | null }> }>;
  }[]) {
    const t = one(row.teachers);
    const p = one(t?.profiles);
    if (p?.name && !map.has(row.student_id)) {
      map.set(row.student_id, { name: p.name, avatar_url: p.avatar_url ?? null });
    }
  }
  return map;
}

async function getAdminBundle(profile: Profile): Promise<AdminProfileBundle> {
  const supabase = await createClient();
  const isSuper = profile.role === 'super_admin';

  const [
    { data: school },
    { data: activeYear },
    activeSemester,
    permissions,
    { count: teacherCount },
    { count: studentCount },
    { count: parentCount },
    { count: classroomCount },
    auditsRes,
  ] = await Promise.all([
    supabase
      .from('school_settings')
      .select('school_name, npsn, logo_url, address, phone, whatsapp, email')
      .limit(1)
      .maybeSingle(),
    supabase
      .from('academic_years')
      .select('name')
      .eq('is_active', true)
      .limit(1)
      .maybeSingle(),
    getActiveSemester(),
    getPermissionsForProfile(profile.id, profile.role),
    supabase.from('teachers').select('id', { count: 'exact', head: true }).eq('is_active', true),
    supabase.from('students').select('id', { count: 'exact', head: true }).eq('is_active', true),
    supabase.from('parents').select('id', { count: 'exact', head: true }),
    supabase.from('classrooms').select('id', { count: 'exact', head: true }).eq('is_active', true),
    isSuper
      ? supabase
          .from('audit_logs')
          .select('id, action, entity_type, created_at')
          .eq('actor_id', profile.id)
          .order('created_at', { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [] }),
  ]);

  return {
    role: profile.role as 'super_admin' | 'admin',
    profile,
    school: school ?? null,
    activePeriod: activeYear?.name
      ? {
          academicYearName: activeYear.name,
          semesterName: activeSemester?.name ?? null,
        }
      : null,
    stats: {
      teachers: teacherCount ?? 0,
      students: studentCount ?? 0,
      parents: parentCount ?? 0,
      classrooms: classroomCount ?? 0,
    },
    permissions,
    recentAudits: (auditsRes?.data ?? []) as AdminProfileBundle['recentAudits'],
  };
}

async function getTeacherBundle(profile: Profile): Promise<TeacherProfileBundle> {
  const supabase = await createClient();

  const [{ data: teacherRow }, permissions, activeSemester] = await Promise.all([
    supabase
      .from('teachers')
      .select(`
        id,
        first_name,
        last_name,
        title_prefix,
        title_suffix,
        gender,
        nuptk,
        status,
        employment_type,
        niy,
        join_date,
        last_education,
        education_major,
        university,
        specialization,
        is_certified,
        nrg,
        bio,
        is_active,
        teacher_personal_data (
          nik,
          birth_place,
          birth_date,
          religion,
          marital_status,
          blood_type,
          ktp_address,
          domicile_address,
          emergency_contact_name,
          emergency_contact_relation,
          emergency_contact_phone
        )
      `)
      .eq('profile_id', profile.id)
      .maybeSingle(),
    getPermissionsForProfile(profile.id, 'guru'),
    getActiveSemester(),
  ]);

  if (!teacherRow) {
    return {
      role: 'guru',
      profile,
      teacher: null,
      personal: null,
      positions: [],
      permissions,
      homerooms: [],
      teachingAssignments: [],
      activeSemesterName: activeSemester?.name ?? null,
      tahsinStudentCount: 0,
    };
  }

  const personal = one(
    (teacherRow as unknown as { teacher_personal_data: Maybe<TeacherPersonalData> }).teacher_personal_data
  );

  const [
    { data: positionRows },
    { data: homeroomRows },
    { data: assignmentRows },
    { count: tahsinCount },
  ] = await Promise.all([
    supabase
      .from('teacher_positions')
      .select(`
        id,
        positions ( code, name, category, is_active, position_permissions ( permission_code ) ),
        classrooms ( name ),
        academic_years ( name )
      `)
      .eq('teacher_id', teacherRow.id)
      .eq('is_active', true),
    supabase
      .from('classrooms')
      .select('id, name, academic_years ( name )')
      .eq('homeroom_teacher_id', teacherRow.id)
      .eq('is_active', true)
      .order('name'),
    activeSemester
      ? supabase
          .from('teaching_assignments')
          .select('id, subjects ( name, code ), classrooms ( name )')
          .eq('teacher_id', teacherRow.id)
          .eq('semester_id', activeSemester.id)
      : supabase
          .from('teaching_assignments')
          .select('id, subjects ( name, code ), classrooms ( name )')
          .eq('teacher_id', teacherRow.id),
    supabase
      .from('tahsin_students')
      .select('id', { count: 'exact', head: true })
      .eq('teacher_id', teacherRow.id)
      .eq('is_active', true),
  ]);

  const positions: TeacherPositionRelation[] = [];
  for (const row of (positionRows ?? []) as unknown as {
    id: string;
    positions: Maybe<{
      code: string;
      name: string;
      category: string;
      is_active: boolean;
      position_permissions: { permission_code: string }[] | null;
    }>;
    classrooms: Maybe<{ name: string }>;
    academic_years: Maybe<{ name: string }>;
  }[]) {
    const pos = one(row.positions);
    if (!pos?.is_active) continue;
    positions.push({
      id: row.id,
      positionName: pos.name,
      positionCode: pos.code,
      category: pos.category,
      classroomName: one(row.classrooms)?.name ?? null,
      academicYearName: one(row.academic_years)?.name ?? null,
      permissions: (pos.position_permissions ?? []).map((p) => p.permission_code),
    });
  }

  const homeroomIds = (homeroomRows ?? []).map((h) => h.id);
  const studentCounts = new Map<string, number>();
  if (homeroomIds.length > 0) {
    const { data: csRows } = await supabase
      .from('class_students')
      .select('classroom_id')
      .in('classroom_id', homeroomIds)
      .eq('status', 'active')
      .is('left_at', null);
    for (const r of csRows ?? []) {
      studentCounts.set(r.classroom_id, (studentCounts.get(r.classroom_id) ?? 0) + 1);
    }
  }

  const homerooms: TeacherHomeroomRelation[] = (
    (homeroomRows ?? []) as unknown as {
      id: string;
      name: string;
      academic_years: Maybe<{ name: string }>;
    }[]
  ).map((h) => ({
    id: h.id,
    name: h.name,
    academicYearName: one(h.academic_years)?.name ?? null,
    studentCount: studentCounts.get(h.id) ?? 0,
  }));

  const teachingAssignments: TeacherTeachingRelation[] = (
    (assignmentRows ?? []) as unknown as {
      id: string;
      subjects: Maybe<{ name: string; code: string | null }>;
      classrooms: Maybe<{ name: string }>;
    }[]
  )
    .map((a) => {
      const sub = one(a.subjects);
      const room = one(a.classrooms);
      if (!sub || !room) return null;
      return {
        id: a.id,
        subjectName: sub.name,
        subjectCode: sub.code,
        classroomName: room.name,
      };
    })
    .filter((a): a is TeacherTeachingRelation => a !== null)
    .sort((a, b) =>
      `${a.classroomName}${a.subjectName}`.localeCompare(`${b.classroomName}${b.subjectName}`)
    );

  return {
    role: 'guru',
    profile,
    teacher: {
      id: teacherRow.id,
      first_name: teacherRow.first_name,
      last_name: teacherRow.last_name,
      title_prefix: teacherRow.title_prefix,
      title_suffix: teacherRow.title_suffix,
      gender: teacherRow.gender,
      nuptk: teacherRow.nuptk,
      status: teacherRow.status,
      employment_type: teacherRow.employment_type,
      niy: teacherRow.niy,
      join_date: teacherRow.join_date,
      last_education: teacherRow.last_education,
      education_major: teacherRow.education_major,
      university: teacherRow.university,
      specialization: teacherRow.specialization,
      is_certified: teacherRow.is_certified,
      nrg: teacherRow.nrg,
      bio: teacherRow.bio,
      is_active: teacherRow.is_active,
    },
    personal,
    positions,
    permissions,
    homerooms,
    teachingAssignments,
    activeSemesterName: activeSemester?.name ?? null,
    tahsinStudentCount: tahsinCount ?? 0,
  };
}

async function getParentBundle(profile: Profile): Promise<ParentProfileBundle> {
  const supabase = await createClient();

  // Sengaja tidak memilih kolom `notes` karena merupakan catatan internal admin.
  const { data: parentRow } = await supabase
    .from('parents')
    .select(`
      id,
      gender,
      occupation,
      workplace,
      address,
      parent_personal_data (
        nik,
        birth_place,
        birth_date,
        religion,
        last_education,
        monthly_income,
        alternate_phone,
        ktp_address,
        domicile_address
      )
    `)
    .eq('profile_id', profile.id)
    .maybeSingle();

  if (!parentRow) {
    return {
      role: 'wali_murid',
      profile,
      parent: null,
      personal: null,
      children: [],
    };
  }

  const personal = one(
    (parentRow as unknown as { parent_personal_data: Maybe<ParentPersonalData> }).parent_personal_data
  );

  const { data: childLinks } = await supabase
    .from('parent_students')
    .select(`
      relationship,
      is_primary,
      students (
        id,
        nis,
        nisn,
        nickname,
        gender,
        status,
        is_active,
        profiles ( name, avatar_url ),
        class_students (
          status,
          left_at,
          classrooms ( id, name, homeroom_teacher_id, academic_years ( name ) )
        )
      )
    `)
    .eq('parent_id', parentRow.id)
    .order('is_primary', { ascending: false });

  type ChildLinkRow = {
    relationship: string;
    is_primary: boolean;
    students: Maybe<{
      id: string;
      nis: string;
      nisn: string | null;
      nickname: string | null;
      gender: string | null;
      status: string;
      is_active: boolean;
      profiles: Maybe<{ name: string; avatar_url: string | null }>;
      class_students:
        | {
            status: string;
            left_at: string | null;
            classrooms: Maybe<{
              id: string;
              name: string;
              homeroom_teacher_id: string | null;
              academic_years: Maybe<{ name: string }>;
            }>;
          }[]
        | null;
    }>;
  };

  const rawRows = ((childLinks ?? []) as unknown as ChildLinkRow[])
    .map((row) => {
      const s = one(row.students);
      if (!s) return null;
      const activeClass = (s.class_students ?? []).find(
        (cs) => cs.status === 'active' && !cs.left_at
      );
      const room = one(activeClass?.classrooms);
      const childProfile = one(s.profiles);
      return {
        studentId: s.id,
        name: childProfile?.name ?? 'Tanpa Nama',
        avatar_url: childProfile?.avatar_url ?? null,
        nis: s.nis,
        nisn: s.nisn,
        nickname: s.nickname,
        gender: s.gender,
        status: s.status,
        is_active: s.is_active,
        relationship: row.relationship,
        is_primary: row.is_primary,
        classroomName: room?.name ?? null,
        academicYearName: one(room?.academic_years)?.name ?? null,
        homeroomTeacherId: room?.homeroom_teacher_id ?? null,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  const homeroomIds = rawRows
    .map((r) => r.homeroomTeacherId)
    .filter((id): id is string => Boolean(id));
  const studentIds = rawRows.map((r) => r.studentId);

  const [homeroomMap, tahsinMap] = await Promise.all([
    lookupTeacherSummaries(homeroomIds),
    lookupActiveTahsinTeachers(studentIds),
  ]);

  const children: ParentChildRelation[] = rawRows
    .map((r) => ({
      studentId: r.studentId,
      name: r.name,
      avatar_url: r.avatar_url,
      nis: r.nis,
      nisn: r.nisn,
      nickname: r.nickname,
      gender: r.gender,
      status: r.status,
      is_active: r.is_active,
      relationship: r.relationship,
      is_primary: r.is_primary,
      classroomName: r.classroomName,
      academicYearName: r.academicYearName,
      homeroomTeacher: r.homeroomTeacherId ? homeroomMap.get(r.homeroomTeacherId) ?? null : null,
      tahsinTeacher: tahsinMap.get(r.studentId) ?? null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    role: 'wali_murid',
    profile,
    parent: {
      id: parentRow.id,
      gender: parentRow.gender,
      occupation: parentRow.occupation,
      workplace: parentRow.workplace,
      address: parentRow.address,
    },
    personal,
    children,
  };
}

async function getStudentBundle(profile: Profile): Promise<StudentProfileBundle> {
  const supabase = await createClient();

  // Sengaja tidak memilih kolom `special_notes` dari tampilan mandiri murid.
  const { data: studentRow } = await supabase
    .from('students')
    .select(`
      id,
      nis,
      nisn,
      nickname,
      gender,
      birth_place,
      birth_date,
      address,
      status,
      enrollment_date,
      previous_school,
      has_kip,
      kip_number,
      hobby,
      is_active,
      student_personal_data (
        nik,
        kk_number,
        birth_certificate_number,
        religion,
        citizenship,
        child_number,
        total_siblings,
        living_with,
        transportation,
        kk_address,
        domicile_address,
        blood_type,
        height_cm,
        weight_kg,
        medical_history,
        special_needs
      ),
      class_students (
        status,
        left_at,
        classrooms ( id, name, homeroom_teacher_id, academic_years ( name ) )
      )
    `)
    .eq('profile_id', profile.id)
    .maybeSingle();

  if (!studentRow) {
    return {
      role: 'murid',
      profile,
      student: null,
      personal: null,
      classroom: null,
      tahsinTeacher: null,
      parents: [],
    };
  }

  const personal = one(
    (studentRow as unknown as { student_personal_data: Maybe<StudentPersonalData> }).student_personal_data
  );

  const activeClassRow = (
    (studentRow as unknown as {
      class_students:
        | {
            status: string;
            left_at: string | null;
            classrooms: Maybe<{
              id: string;
              name: string;
              homeroom_teacher_id: string | null;
              academic_years: Maybe<{ name: string }>;
            }>;
          }[]
        | null;
    }).class_students ?? []
  ).find((cs) => cs.status === 'active' && !cs.left_at);
  const room = one(activeClassRow?.classrooms);

  // Ambil daftar tautan wali lewat RLS murid terlebih dahulu (hanya ID, hubungan, is_primary).
  const { data: parentLinks } = await supabase
    .from('parent_students')
    .select('parent_id, relationship, is_primary')
    .eq('student_id', studentRow.id)
    .order('is_primary', { ascending: false });

  const parentIds = (parentLinks ?? []).map((pl) => pl.parent_id);

  const [homeroomMap, tahsinMap, parentSummaryRes] = await Promise.all([
    room?.homeroom_teacher_id
      ? lookupTeacherSummaries([room.homeroom_teacher_id])
      : Promise.resolve(new Map<string, PersonSummary>()),
    lookupActiveTahsinTeachers([studentRow.id]),
    parentIds.length > 0
      ? createAdminClient()
          .from('parents')
          // Hanya kolom tampilan aman — jangan pernah mengambil NIK/penghasilan/catatan admin!
          .select('id, occupation, profiles(name, avatar_url, phone)')
          .in('id', parentIds)
      : Promise.resolve({ data: [] }),
  ]);

  const parentInfoMap = new Map<
    string,
    { name: string; avatarUrl: string | null; phone: string | null; occupation: string | null }
  >();
  for (const row of (parentSummaryRes?.data ?? []) as unknown as {
    id: string;
    occupation: string | null;
    profiles: Maybe<{ name: string; avatar_url: string | null; phone: string | null }>;
  }[]) {
    const p = one(row.profiles);
    parentInfoMap.set(row.id, {
      name: p?.name ?? 'Wali Murid',
      avatarUrl: p?.avatar_url ?? null,
      phone: p?.phone ?? null,
      occupation: row.occupation ?? null,
    });
  }

  const parents: StudentParentRelation[] = (parentLinks ?? []).map((pl) => {
    const info = parentInfoMap.get(pl.parent_id);
    return {
      parentId: pl.parent_id,
      relationship: pl.relationship,
      isPrimary: pl.is_primary,
      name: info?.name ?? 'Wali Murid',
      avatarUrl: info?.avatarUrl ?? null,
      phone: info?.phone ?? null,
      occupation: info?.occupation ?? null,
    };
  });

  return {
    role: 'murid',
    profile,
    student: {
      id: studentRow.id,
      nis: studentRow.nis,
      nisn: studentRow.nisn,
      nickname: studentRow.nickname,
      gender: studentRow.gender,
      birth_place: studentRow.birth_place,
      birth_date: studentRow.birth_date,
      address: studentRow.address,
      status: studentRow.status,
      enrollment_date: studentRow.enrollment_date,
      previous_school: studentRow.previous_school,
      has_kip: studentRow.has_kip,
      kip_number: studentRow.kip_number,
      hobby: studentRow.hobby,
      is_active: studentRow.is_active,
    },
    personal,
    classroom: room
      ? {
          id: room.id,
          name: room.name,
          academicYearName: one(room.academic_years)?.name ?? null,
          homeroomTeacher: room.homeroom_teacher_id
            ? homeroomMap.get(room.homeroom_teacher_id) ?? null
            : null,
        }
      : null,
    tahsinTeacher: tahsinMap.get(studentRow.id) ?? null,
    parents,
  };
}

export async function getMyProfileBundle(profile: Profile): Promise<UserProfileBundle> {
  switch (profile.role) {
    case 'super_admin':
    case 'admin':
      return getAdminBundle(profile);
    case 'guru':
      return getTeacherBundle(profile);
    case 'wali_murid':
      return getParentBundle(profile);
    case 'murid':
      return getStudentBundle(profile);
  }
}
