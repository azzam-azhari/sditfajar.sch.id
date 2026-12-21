export interface AssignmentItem {
  id: string;
  title: string;
  description: string;
  instructions: string | null;
  file_path: string | null;
  status: 'draft' | 'published' | 'closed';
  due_at: string | null;
  allow_late_submission: boolean;
  late_tolerance_minutes: number | null;
  max_score: number;
  classroom_id: string;
  subject_id: string;
  semester_id: string;
  classrooms: { name: string } | null;
  subjects: { name: string } | null;
}

export interface SubmissionItem {
  id: string;
  assignment_id: string;
  student_id: string;
  answer_text: string | null;
  file_path: string | null;
  status: 'not_submitted' | 'submitted' | 'late' | 'graded';
  submitted_at: string | null;
  score: number | null;
  feedback: string | null;
  students: { nis: string; profiles: { name: string } | null } | null;
}

export interface MemberItem {
  classroom_id: string;
  student_id: string;
  students: { nis: string; profiles: { name: string } | null } | null;
}

export interface RosterRow {
  studentId: string;
  nis: string;
  name: string;
  submission: SubmissionItem | null;
}

export interface AssignmentStats {
  submitted: number;
  graded: number;
  late: number;
  total: number;
}
