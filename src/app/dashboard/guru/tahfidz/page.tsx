import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getActiveAcademicYear } from '@/lib/data/reference';
import { getTeacherContext } from '@/lib/data/lms';
import {
  getActiveTahsinLinks, getLatestQuranRecords, getTahfidzRecap, getTahfidzRecords, getTahsinRecords, getTilawahRecords,
  isTahfidzSubject, type TahfidzRecapRow,
} from '@/lib/data/tahfidz';
import { jakartaToday } from '@/lib/date';
import { getSurah } from '@/constants/quran';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import { SectionCard } from '@/components/lms/section-card';
import { buildQuranTimeline, surahLabel, tahsinLabel, tilawahLabel } from '@/components/lms/tahfidz-views';
import { QuranProgressPanels } from '@/components/lms/quran-progress';
import { TahfidzClient, type StudentOption, type RecapRow, type TahfidzTab } from './_components/tahfidz-client';
import type { BinaanRow, CandidateOption } from './_components/murid-binaan';

export const instant = false;

type MemberRow = {
  student_id: string;
  classroom_id: string;
  classrooms: { name: string } | null;
  students: { nis: string; profiles: { name: string } | null } | null;
};

const TABS: TahfidzTab[] = ['bacaan', 'tahsin', 'tahfidz', 'riwayat', 'binaan', 'rekap'];

export default async function GuruTahfidzPage(props: { searchParams: Promise<{ murid?: string; tab?: string }> }) {
  const { user } = await requireRole(['guru']);
  const ctx = await getTeacherContext(user.id);
  if (!ctx) return <EmptyState title="Profil guru belum terhubung" description="Hubungi admin sekolah." />;
  const params = await props.searchParams;
  const isCoordinator = ctx.permissions.includes('tahfidz.koordinator');
  const isTahsinTeacher = ctx.permissions.includes('tahsin.pengajar');

  const classIds = new Set([
    ...ctx.homerooms.map((h) => h.id),
    ...ctx.assignments.filter((a) => isTahfidzSubject(a.subject)).map((a) => a.classroom.id),
  ]);

  // Pengajar tahsin & koordinator memuat semua murid aktif pada tahun ajaran aktif; guru lain hanya kelas yang diampu.
  const loadAll = isCoordinator || isTahsinTeacher;
  const supabase = await createClient();
  const activeYear = await getActiveAcademicYear();
  let memberQuery = supabase
    .from('class_students')
    .select('student_id, classroom_id, classrooms!inner(name, academic_year_id), students(nis, profiles(name))')
    .eq('status', 'active')
    .is('left_at', null)
    .eq('classrooms.academic_year_id', activeYear?.id ?? '00000000-0000-0000-0000-000000000000');
  if (!loadAll) memberQuery = memberQuery.in('classroom_id', classIds.size ? [...classIds] : ['00000000-0000-0000-0000-000000000000']);

  // Murid binaan tahsin aktif (semua pengajar: untuk menandai murid yang sudah dipegang).
  // Diambil bersamaan dengan daftar murid karena keduanya tidak saling bergantung.
  const [links, { data: members }] = await Promise.all([
    isTahsinTeacher || isCoordinator ? getActiveTahsinLinks() : Promise.resolve([]),
    memberQuery,
  ]);
  const myLinks = links.filter((l) => l.teacher_id === ctx.teacherId);
  const myTahsinIds = new Set(myLinks.map((l) => l.student_id));

  const allStudents: (StudentOption & { classroomId: string })[] = ((members ?? []) as unknown as MemberRow[])
    .map((m) => ({
      id: m.student_id,
      label: `${m.students?.profiles?.name ?? '-'} · ${m.classrooms?.name ?? '-'}`,
      name: m.students?.profiles?.name ?? '-',
      nis: m.students?.nis ?? '-',
      classroom: m.classrooms?.name ?? '-',
      classroomId: m.classroom_id,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  // Yang boleh dinilai: murid yang diampu atau murid binaan tahsin (koordinator: semua).
  const students: StudentOption[] = allStudents
    .filter((s) => isCoordinator || classIds.has(s.classroomId) || myTahsinIds.has(s.id))
    .map((s) => ({ id: s.id, label: s.label, name: s.name, nis: s.nis, classroom: s.classroom }));

  const header = (
    <PageHeader
      title="Tahfidz & Tahsin"
      description="Catat bacaan Al-Qur'an, tahsin, dan hafalan murid beserta nilainya. Semua catatan tersimpan di tab Riwayat."
    />
  );

  if (students.length === 0 && !isTahsinTeacher) {
    return (
      <div className="space-y-6">
        {header}
        <EmptyState
          title="Belum ada murid yang dapat Anda nilai"
          description="Anda belum menjadi wali kelas, pengampu mapel Tahfidz, Pengajar Tahsin, atau koordinator tahfidz."
        />
      </div>
    );
  }

  const selected = students.find((s) => s.id === params.murid) ?? students[0] ?? null;
  const binaanIds = [...myTahsinIds];
  const selectedIds = selected ? [selected.id] : [];
  // Riwayat lengkap hanya untuk murid terpilih; rekap koordinator & batas terakhir binaan
  // dihitung di database agar tidak memuat seluruh riwayat semua murid.
  const [selectedRecords, tahsinRecords, tilawahRecords, recapByStudent, binaanLatest] = await Promise.all([
    getTahfidzRecords(selectedIds),
    getTahsinRecords(selectedIds),
    getTilawahRecords(selectedIds),
    isCoordinator ? getTahfidzRecap(students.map((s) => s.id)) : Promise.resolve(new Map<string, TahfidzRecapRow>()),
    getLatestQuranRecords(binaanIds),
  ]);

  const recap: RecapRow[] = isCoordinator
    ? students.map((s) => {
        const r = recapByStudent.get(s.id);
        return {
          studentId: s.id,
          nis: s.nis,
          name: s.name,
          classroom: s.classroom,
          records: r?.records ?? 0,
          ayat: r?.ayat ?? 0,
          pages: r ? Math.round(r.pages * 10) / 10 : 0,
          highestJuz: r ? getSurah(r.max_surah)?.juz ?? null : null,
          lastDate: r?.last_record_date ?? null,
          lastSurah: r ? `${getSurah(r.last_surah)?.name ?? '-'} ${r.last_ayat_start}–${r.last_ayat_end}` : null,
          lastPredicate: r?.last_predicate ?? null,
        };
      })
    : [];

  const studentById = new Map(allStudents.map((s) => [s.id, s]));
  const binaanRows: BinaanRow[] = myLinks
    .map((l) => {
      const s = studentById.get(l.student_id);
      const lastTahsin = binaanLatest.tahsin.get(l.student_id);
      const lastTahfidz = binaanLatest.tahfidz.get(l.student_id);
      const lastTilawah = binaanLatest.tilawah.get(l.student_id);
      return {
        linkId: l.id,
        studentId: l.student_id,
        name: s?.name ?? '-',
        nis: s?.nis ?? '-',
        classroom: s?.classroom ?? '-',
        tilawahLimit: lastTilawah ? tilawahLabel(lastTilawah) : null,
        tahsinLimit: lastTahsin ? tahsinLabel(lastTahsin.level, lastTahsin.page_end) : null,
        tahfidzLimit: lastTahfidz ? `${surahLabel(lastTahfidz.surah_number)} ayat ${lastTahfidz.ayat_end}` : null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const heldBy = new Map(links.map((l) => [l.student_id, l.teacherName]));
  const seen = new Set<string>();
  const candidates: CandidateOption[] = isTahsinTeacher
    ? allStudents
        .filter((s) => !myTahsinIds.has(s.id) && !seen.has(s.id) && seen.add(s.id))
        .map((s) => ({ studentId: s.id, name: s.name, nis: s.nis, classroom: s.classroom, heldBy: heldBy.get(s.id) ?? null }))
    : [];

  const requestedTab = TABS.find((t) => t === params.tab) ?? (params.tab === 'setoran' ? 'tahfidz' : undefined);
  const initialTab: TahfidzTab = requestedTab ?? (selected ? (isTahsinTeacher ? 'bacaan' : 'tahfidz') : 'binaan');

  return (
    <div className="space-y-6">
      {header}
      {selected ? (
        <SectionCard title={`Progres ${selected.name}`} description={`NIS ${selected.nis} · ${selected.classroom}`}>
          <QuranProgressPanels tilawah={tilawahRecords} tahsin={tahsinRecords} tahfidz={selectedRecords} />
        </SectionCard>
      ) : (
        <EmptyState
          title="Belum ada murid binaan"
          description="Sebagai Pengajar Tahsin, pilih murid dari rombel mana pun di tab Murid Binaan untuk mulai menilai."
        />
      )}
      <TahfidzClient
        key={selected?.id ?? 'none'}
        currentUserId={user.id}
        students={students}
        selectedStudentId={selected?.id ?? null}
        records={selectedRecords}
        tahsinRecords={tahsinRecords}
        tilawahRecords={tilawahRecords}
        timeline={buildQuranTimeline(tilawahRecords, tahsinRecords, selectedRecords)}
        today={jakartaToday()}
        isCoordinator={isCoordinator}
        isTahsinTeacher={isTahsinTeacher}
        recap={recap}
        binaanRows={binaanRows}
        candidates={candidates}
        initialTab={initialTab}
      />
    </div>
  );
}
