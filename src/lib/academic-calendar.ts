/**
 * Kalender semester sekolah. Nama semester hanya Ganjil/Genap dan tanggalnya mengikuti
 * kalender akademik (rentang belajar sampai pembagian rapor; libur semester tidak disimpan):
 *   Ganjil: 13 Juli – 23 Desember tahun awal tahun ajaran
 *   Genap : 11 Januari – 25 Juni tahun akhir tahun ajaran
 */
export const SEMESTER_TERMS = ['Ganjil', 'Genap'] as const;
export type SemesterTerm = (typeof SEMESTER_TERMS)[number];

export const semesterName = (term: SemesterTerm): string => `Semester ${term}`;

/** Tahun awal dari nama "2026/2027"; bila tak terbaca, dari tahun tanggal mulai tahun ajaran. */
export function academicStartYear(yearName: string, fallbackStartDate: string): number {
  const match = /^\s*(\d{4})\s*\/\s*\d{4}/.exec(yearName);
  return Number(match ? match[1] : fallbackStartDate.slice(0, 4));
}

export function semesterSchedule(term: SemesterTerm, startYear: number): { start_date: string; end_date: string } {
  return term === 'Ganjil'
    ? { start_date: `${startYear}-07-13`, end_date: `${startYear}-12-23` }
    : { start_date: `${startYear + 1}-01-11`, end_date: `${startYear + 1}-06-25` };
}
