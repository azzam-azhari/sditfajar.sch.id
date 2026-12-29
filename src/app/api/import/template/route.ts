import { NextRequest, NextResponse } from 'next/server';
import { getCurrentProfile } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import {
  buildParentWorkbook,
  buildStudentWorkbook,
  buildTeacherWorkbook,
} from '@/lib/import-templates';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

async function getActiveClassroomNames(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('classrooms')
    .select('name, academic_years!inner(is_active)')
    .eq('academic_years.is_active', true)
    .order('name');
  const names = (data ?? []).map((row) => row.name.trim()).filter(Boolean);
  return names.length > 0 ? names : ['Kelas 1'];
}

export async function GET(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile || !profile.is_active) {
    return new NextResponse('Sesi login diperlukan.', { status: 401 });
  }
  if (profile.must_change_password) {
    return new NextResponse('Ganti password Anda terlebih dahulu.', { status: 403 });
  }
  if (profile.role !== 'admin' && profile.role !== 'super_admin') {
    return new NextResponse('Akses ditolak.', { status: 403 });
  }

  const searchParams = request.nextUrl.searchParams;
  const type = searchParams.get('type') || 'siswa';

  if (type !== 'siswa' && type !== 'guru' && type !== 'wali_murid') {
    return new NextResponse('Tipe template tidak dikenali.', { status: 400 });
  }

  const format = searchParams.get('format');
  if (format && format !== 'xlsx') {
    return new NextResponse('Format template tidak didukung. Gunakan format xlsx.', { status: 400 });
  }
  const activeClassrooms = type === 'siswa' ? await getActiveClassroomNames() : [];

  const buffer =
    type === 'siswa'
      ? await buildStudentWorkbook(activeClassrooms)
      : type === 'guru'
        ? await buildTeacherWorkbook()
        : await buildParentWorkbook();

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': XLSX_TYPE,
      'Content-Disposition': `attachment; filename="template_import_${type}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
