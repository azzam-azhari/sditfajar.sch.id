import { NextRequest, NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { getCurrentProfile, getPermissionsForProfile } from '@/lib/supabase/auth-helpers';
import { getTeacherAttendanceRecap, isRecapMonth } from '@/lib/data/teacher-attendance-recap';
import { formatDate } from '@/lib/date';

const HEADER_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };

function addSheet(
  workbook: ExcelJS.Workbook,
  name: string,
  title: string,
  columns: { header: string; width: number }[],
  rows: (string | number)[][]
) {
  const sheet = workbook.addWorksheet(name);
  sheet.columns = columns.map((c) => ({ width: c.width }));

  const titleRow = sheet.addRow([title]);
  titleRow.font = { bold: true, size: 13 };
  sheet.mergeCells(1, 1, 1, columns.length);
  sheet.addRow([]);

  const header = sheet.addRow(columns.map((c) => c.header));
  header.font = { bold: true };
  header.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.border = { bottom: { style: 'thin' } };
  });
  sheet.views = [{ state: 'frozen', ySplit: header.number }];

  for (const row of rows) sheet.addRow(row);
  return sheet;
}

/** Unduh rekap presensi guru satu bulan sebagai .xlsx. Khusus permission laporan.lihat_semua. */
export async function GET(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile || !profile.is_active) return new NextResponse('Silakan login terlebih dahulu.', { status: 401 });
  if (profile.must_change_password) {
    return new NextResponse('Ganti password Anda terlebih dahulu.', { status: 403 });
  }

  const permissions = await getPermissionsForProfile(profile.id, profile.role);
  if (
    !permissions.includes('laporan.lihat_semua') &&
    !permissions.includes('presensi.kelola')
  ) {
    return new NextResponse('Anda tidak memiliki akses ke rekap presensi guru.', { status: 403 });
  }

  const month = request.nextUrl.searchParams.get('bulan');
  if (!isRecapMonth(month)) return new NextResponse('Parameter bulan harus berformat YYYY-MM.', { status: 400 });

  const recap = await getTeacherAttendanceRecap(month);

  const workbook = new ExcelJS.Workbook();
  workbook.created = new Date();

  addSheet(
    workbook,
    'Ringkasan',
    `Rekap Presensi Guru — ${month}`,
    [
      { header: 'No', width: 6 },
      { header: 'Nama Guru', width: 36 },
      { header: 'Hari Hadir', width: 12 },
      { header: 'Tepat Waktu', width: 13 },
      { header: 'Terlambat', width: 12 },
      { header: 'Tanpa Check-out', width: 16 },
      { header: 'Izin/Sakit/Cuti', width: 15 },
      { header: 'Alpa', width: 8 },
      { header: 'Rata-rata Check-in', width: 18 },
    ],
    recap.teachers.map((t, i) => [i + 1, t.name, t.daysPresent, t.onTime, t.late, t.missingCheckOut, t.leaveDays, t.absent, t.averageCheckIn ?? '-'])
  );

  addSheet(
    workbook,
    'Detail Harian',
    `Detail Presensi Guru — ${month}`,
    [
      { header: 'Tanggal', width: 14 },
      { header: 'Nama Guru', width: 36 },
      { header: 'Check-in', width: 11 },
      { header: 'Status', width: 16 },
      { header: 'Jarak Check-in (m)', width: 18 },
      { header: 'Koordinat Check-in', width: 24 },
      { header: 'Check-out', width: 11 },
      { header: 'Jarak Check-out (m)', width: 19 },
      { header: 'Koordinat Check-out', width: 24 },
      { header: 'Status Foto', width: 20 },
      { header: 'Keterangan', width: 40 },
    ],
    recap.days.map((d) => {
      const photoStatus =
        d.checkInPhoto === 'available' || d.checkOutPhoto === 'available'
          ? 'Tersedia'
          : d.checkInPhoto === 'purged' || d.checkOutPhoto === 'purged'
            ? 'Dihapus > 2 bln'
            : '-';
      return [
        formatDate(d.date),
        d.teacherName,
        d.checkIn ?? '-',
        d.statusLabel,
        d.checkInDistance ?? '-',
        d.checkInLat !== null && d.checkInLng !== null ? `${d.checkInLat}, ${d.checkInLng}` : '-',
        d.checkOut ?? '-',
        d.checkOutDistance ?? '-',
        d.checkOutLat !== null && d.checkOutLng !== null
          ? `${d.checkOutLat}, ${d.checkOutLng}`
          : '-',
        photoStatus,
        d.note ?? '-',
      ];
    })
  );

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buffer as ArrayBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="rekap-presensi-guru-${month}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
