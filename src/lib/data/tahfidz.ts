import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { countAyatInRange, getSurah } from '@/constants/quran';
import type { TahfidzPredicate, TahsinLevel } from '@/constants/quran';
import type { Database } from '@/types/database.types';

export interface TahfidzRecordView {
  id: string;
  student_id: string;
  teacher_id: string;
  surah_number: number;
  ayat_start: number;
  ayat_end: number;
  pages: number | null;
  score_tajwid: number | null;
  score_makhraj: number | null;
  score_kelancaran: number | null;
  predicate: TahfidzPredicate;
  record_date: string;
  notes: string | null;
  profiles: { name: string } | null;
}

export interface TahfidzSummary {
  totalRecords: number;
  totalAyat: number;
  totalPages: number;
  surahCount: number;
  highestJuz: number | null;
  last: TahfidzRecordView | null;
}

const SCORES = 'score_tajwid, score_makhraj, score_kelancaran';
const SELECT = `id, student_id, teacher_id, surah_number, ayat_start, ayat_end, pages, ${SCORES}, predicate, record_date, notes, profiles(name)`;

/** Riwayat setoran (RLS: murid sendiri, wali anaknya, guru berwenang, koordinator semua). */
export async function getTahfidzRecords(studentIds: string[] | null): Promise<TahfidzRecordView[]> {
  const supabase = await createClient();
  let query = supabase.from('tahfidz_records').select(SELECT).order('record_date', { ascending: false }).order('created_at', { ascending: false });
  if (studentIds) {
    if (studentIds.length === 0) return [];
    query = query.in('student_id', studentIds);
  }
  const { data } = await query;
  return ((data ?? []) as unknown as TahfidzRecordView[]).map((r) => ({ ...r, pages: r.pages === null ? null : Number(r.pages) }));
}

export function summarizeTahfidz(records: TahfidzRecordView[]): TahfidzSummary {
  const juzs = records.map((r) => getSurah(r.surah_number)?.juz).filter((j): j is number => typeof j === 'number');
  return {
    totalRecords: records.length,
    totalAyat: records.reduce((sum, r) => sum + (r.ayat_end - r.ayat_start + 1), 0),
    totalPages: Math.round(records.reduce((sum, r) => sum + (r.pages ?? 0), 0) * 10) / 10,
    surahCount: new Set(records.map((r) => r.surah_number)).size,
    highestJuz: juzs.length ? Math.max(...juzs) : null,
    last: records[0] ?? null,
  };
}

/** Rekap tahfidz per murid dihitung di database (RPC tahfidz_recap, RLS pemanggil berlaku). */
export async function getTahfidzRecap(studentIds: string[]): Promise<Map<string, TahfidzRecapRow>> {
  if (studentIds.length === 0) return new Map();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('tahfidz_recap', { p_student_ids: studentIds });
  if (error) throw new Error(`Gagal memuat rekap tahfidz: ${error.message}`);
  return new Map((data ?? []).map((r) => [r.student_id, { ...r, pages: Number(r.pages) }]));
}

export type TahfidzRecapRow = Database['public']['Functions']['tahfidz_recap']['Returns'][number];

// ============================================================================
// TAHSIN
// ============================================================================

export interface TahsinRecordView {
  id: string;
  student_id: string;
  teacher_id: string;
  level: TahsinLevel;
  page_start: number;
  page_end: number;
  score_tajwid: number | null;
  score_makhraj: number | null;
  score_kelancaran: number | null;
  predicate: TahfidzPredicate;
  record_date: string;
  notes: string | null;
  profiles: { name: string } | null;
}

export interface TahsinSummary {
  totalRecords: number;
  averageScore: number | null;
  last: TahsinRecordView | null;
}

const TAHSIN_SELECT = `id, student_id, teacher_id, level, page_start, page_end, ${SCORES}, predicate, record_date, notes, profiles(name)`;

/** Riwayat setoran tahsin (RLS sama dengan tahfidz_records). */
export async function getTahsinRecords(studentIds: string[] | null): Promise<TahsinRecordView[]> {
  const supabase = await createClient();
  let query = supabase.from('tahsin_records').select(TAHSIN_SELECT).order('record_date', { ascending: false }).order('created_at', { ascending: false });
  if (studentIds) {
    if (studentIds.length === 0) return [];
    query = query.in('student_id', studentIds);
  }
  const { data } = await query;
  return (data ?? []) as unknown as TahsinRecordView[];
}

/** Rata-rata nilai aspek yang terisi pada satu setoran; null bila tidak ada nilai. */
export function recordAverage(r: Pick<TahsinRecordView, 'score_tajwid' | 'score_makhraj' | 'score_kelancaran'>): number | null {
  const values = [r.score_tajwid, r.score_makhraj, r.score_kelancaran].filter((v): v is number => typeof v === 'number');
  return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
}

export function summarizeTahsin(records: TahsinRecordView[]): TahsinSummary {
  const averages = records.map(recordAverage).filter((v): v is number => v !== null);
  return {
    totalRecords: records.length,
    averageScore: averages.length ? Math.round(averages.reduce((a, b) => a + b, 0) / averages.length) : null,
    last: records[0] ?? null,
  };
}

// ============================================================================
// TILAWAH (bacaan Al-Qur'an)
// ============================================================================

export interface TilawahRecordView {
  id: string;
  student_id: string;
  teacher_id: string;
  surah_start: number;
  ayat_start: number;
  surah_end: number;
  ayat_end: number;
  score_tajwid: number | null;
  score_makhraj: number | null;
  score_kelancaran: number | null;
  predicate: TahfidzPredicate;
  record_date: string;
  notes: string | null;
  profiles: { name: string } | null;
}

export interface TilawahSummary {
  totalRecords: number;
  totalAyat: number;
  averageScore: number | null;
  last: TilawahRecordView | null;
}

const TILAWAH_SELECT = `id, student_id, teacher_id, surah_start, ayat_start, surah_end, ayat_end, ${SCORES}, predicate, record_date, notes, profiles(name)`;

/** Riwayat bacaan (RLS sama dengan tahfidz_records). */
export async function getTilawahRecords(studentIds: string[] | null): Promise<TilawahRecordView[]> {
  const supabase = await createClient();
  let query = supabase.from('tilawah_records').select(TILAWAH_SELECT).order('record_date', { ascending: false }).order('created_at', { ascending: false });
  if (studentIds) {
    if (studentIds.length === 0) return [];
    query = query.in('student_id', studentIds);
  }
  const { data } = await query;
  return (data ?? []) as unknown as TilawahRecordView[];
}

export function summarizeTilawah(records: TilawahRecordView[]): TilawahSummary {
  const averages = records.map(recordAverage).filter((v): v is number => v !== null);
  return {
    totalRecords: records.length,
    totalAyat: records.reduce((sum, r) => sum + countAyatInRange(r.surah_start, r.ayat_start, r.surah_end, r.ayat_end), 0),
    averageScore: averages.length ? Math.round(averages.reduce((a, b) => a + b, 0) / averages.length) : null,
    last: records[0] ?? null,
  };
}

export interface TahsinStudentLink {
  id: string;
  student_id: string;
  teacher_id: string;
  teacherName: string;
}

/** Semua murid binaan tahsin aktif (RLS: pengajar tahsin, koordinator, admin). */
export async function getActiveTahsinLinks(): Promise<TahsinStudentLink[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('tahsin_students')
    .select('id, student_id, teacher_id, teachers(profiles(name))')
    .eq('is_active', true);
  type Row = { id: string; student_id: string; teacher_id: string; teachers: { profiles: { name: string } | null } | null };
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    id: r.id,
    student_id: r.student_id,
    teacher_id: r.teacher_id,
    teacherName: r.teachers?.profiles?.name ?? '-',
  }));
}

export function isTahfidzSubject(subject: { code: string | null; name: string }): boolean {
  const code = (subject.code ?? '').toUpperCase();
  return code === 'TFZ' || code === 'TAHFIDZ' || /tahfidz/i.test(subject.name);
}

export interface LatestQuranRecords {
  tahfidz: Map<string, TahfidzRecordView>;
  tahsin: Map<string, TahsinRecordView>;
  tilawah: Map<string, TilawahRecordView>;
}

/** Setoran terakhir per murid untuk tiap jenis (RPC quran_latest_records, RLS pemanggil berlaku). */
export async function getLatestQuranRecords(studentIds: string[]): Promise<LatestQuranRecords> {
  const latest: LatestQuranRecords = { tahfidz: new Map(), tahsin: new Map(), tilawah: new Map() };
  if (studentIds.length === 0) return latest;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('quran_latest_records', { p_student_ids: studentIds });
  if (error) throw new Error(`Gagal memuat setoran terakhir: ${error.message}`);
  for (const row of data ?? []) {
    const record = row.record as unknown;
    if (row.kind === 'tahfidz') latest.tahfidz.set(row.student_id, record as TahfidzRecordView);
    else if (row.kind === 'tahsin') latest.tahsin.set(row.student_id, record as TahsinRecordView);
    else if (row.kind === 'tilawah') latest.tilawah.set(row.student_id, record as TilawahRecordView);
  }
  return latest;
}
