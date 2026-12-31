import type { ExtracurricularAttendanceStatus } from '@/validations/extracurricular.schema';

export interface ExtracurricularAttendanceSummary {
  present: number;
  excused: number;
  sick: number;
  absent: number;
  total: number;
  rate: number | null;
}

/** Hitung ringkasan status kehadiran ekstrakurikuler (H/I/S/A + persentase Hadir). */
export function summarizeExtracurricularAttendance(
  records: ReadonlyArray<{ status: ExtracurricularAttendanceStatus | string }>
): ExtracurricularAttendanceSummary {
  let present = 0;
  let excused = 0;
  let sick = 0;
  let absent = 0;

  for (const record of records) {
    if (record.status === 'present') present += 1;
    else if (record.status === 'excused') excused += 1;
    else if (record.status === 'sick') sick += 1;
    else if (record.status === 'absent') absent += 1;
  }

  const total = present + excused + sick + absent;
  return {
    present,
    excused,
    sick,
    absent,
    total,
    rate: total > 0 ? Math.round((present / total) * 100) : null,
  };
}
