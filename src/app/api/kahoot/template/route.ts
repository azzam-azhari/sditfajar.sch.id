import { NextResponse } from 'next/server';
import { getCurrentProfile } from '@/lib/supabase/auth-helpers';
import { buildKahootTemplateWorkbook } from '@/lib/kahoot-import';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile || !profile.is_active) {
    return new NextResponse('Sesi login diperlukan.', { status: 401 });
  }
  if (profile.must_change_password) {
    return new NextResponse('Ganti password Anda terlebih dahulu.', { status: 403 });
  }
  if (!['super_admin', 'admin', 'guru'].includes(profile.role)) {
    return new NextResponse('Akses ditolak.', { status: 403 });
  }

  const buffer = await buildKahootTemplateWorkbook();
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': XLSX_TYPE,
      'Content-Disposition': 'attachment; filename="template_soal_kahoot.xlsx"',
      'Cache-Control': 'no-store',
    },
  });
}
