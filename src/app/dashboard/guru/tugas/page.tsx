import Link from 'next/link';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getTeacherContext } from '@/lib/data/lms';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/common/empty-state';
import { Button } from '@/components/ui/button';
import { TugasClient, type AssignmentItem, type SubmissionItem, type MemberItem } from './_components/tugas-client';

export const instant = false;

export default async function GuruTugasPage(props: { searchParams: Promise<{ arsip?: string }> }) {
  const { user } = await requireRole(['guru']);
  const ctx = await getTeacherContext(user.id);
  if (!ctx) {
    return <EmptyState title="Profil guru belum terhubung" description="Hubungi admin sekolah." />;
  }

  const { arsip } = await props.searchParams;
  const showArchive = arsip === '1';

  const supabase = await createClient();
  let assignments: AssignmentItem[] = [];
  if (showArchive || ctx.activeSemesterId) {
    let query = supabase
      .from('assignments')
      .select(
        'id, title, description, instructions, file_path, status, due_at, allow_late_submission, late_tolerance_minutes, max_score, classroom_id, subject_id, semester_id, created_at, classrooms(name), subjects(name)'
      )
      .eq('teacher_id', ctx.teacherId)
      .order('due_at', { ascending: false, nullsFirst: false });
    if (!showArchive && ctx.activeSemesterId) {
      query = query.eq('semester_id', ctx.activeSemesterId);
    }
    const res = await query;
    assignments = (res.data ?? []) as unknown as AssignmentItem[];
  }

  const assignmentIds = assignments.map((a) => a.id);
  const classroomIds = Array.from(new Set(assignments.map((a) => a.classroom_id)));

  const [{ data: submissions }, { data: members }] = await Promise.all([
    assignmentIds.length
      ? supabase
          .from('assignment_submissions')
          .select('id, assignment_id, student_id, answer_text, file_path, status, submitted_at, score, feedback, students(nis, profiles(name))')
          .in('assignment_id', assignmentIds)
      : Promise.resolve({ data: [] }),
    classroomIds.length
      ? supabase
          .from('class_students')
          .select('classroom_id, student_id, students(nis, profiles(name))')
          .in('classroom_id', classroomIds)
          .eq('status', 'active')
          .is('left_at', null)
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title="Tugas & Penilaian"
        description={
          showArchive
            ? 'Menampilkan seluruh tugas termasuk arsip semester sebelumnya.'
            : 'Buat tugas, pantau pengumpulan, dan beri nilai pada semester aktif.'
        }
        className="pb-4 sm:pb-5"
      >
        <Button asChild variant="outline" size="sm" className="h-8 text-xs">
          <Link href={showArchive ? '/dashboard/guru/tugas' : '/dashboard/guru/tugas?arsip=1'}>
            {showArchive ? 'Semester Aktif Saja' : 'Lihat Arsip Semester Lalu'}
          </Link>
        </Button>
      </PageHeader>
      <TugasClient
        initialAssignments={assignments}
        submissions={(submissions ?? []) as unknown as SubmissionItem[]}
        members={(members ?? []) as unknown as MemberItem[]}
        teachingAssignments={ctx.assignments}
      />
    </div>
  );
}
