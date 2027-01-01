-- 069_student_qr_and_id_card.sql
-- Absensi Murid Scan QR Code (Masuk 07:00 WIB & Pulang), QR Token otomatis per siswa,
-- konfigurasi ID Card 3D, dan hak akses Admin + Super Admin untuk school_settings.

BEGIN;

-- 1. QR Code pribadi otomatis untuk setiap siswa terdaftar (lama & baru)
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS qr_token text;

UPDATE public.students
SET qr_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
WHERE qr_token IS NULL OR btrim(qr_token) = '';

ALTER TABLE public.students
  ALTER COLUMN qr_token SET DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

ALTER TABLE public.students
  ALTER COLUMN qr_token SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_students_qr_token
  ON public.students (qr_token);

-- 2. Pengaturan ID Card & batas jam masuk QR di school_settings
ALTER TABLE public.school_settings
  ADD COLUMN IF NOT EXISTS id_card_config jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.school_settings
  ADD COLUMN IF NOT EXISTS qr_check_in_deadline text NOT NULL DEFAULT '07:00';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'school_settings_qr_deadline_format_chk'
      AND conrelid = 'public.school_settings'::regclass
  ) THEN
    ALTER TABLE public.school_settings
      ADD CONSTRAINT school_settings_qr_deadline_format_chk
      CHECK (qr_check_in_deadline ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
  END IF;
END $$;

-- 3. Buka akses tulis school_settings untuk Admin & Super Admin
DROP POLICY IF EXISTS "School settings super admin only write insert" ON public.school_settings;
DROP POLICY IF EXISTS "School settings super admin only write update" ON public.school_settings;
DROP POLICY IF EXISTS "School settings super admin only write delete" ON public.school_settings;
DROP POLICY IF EXISTS "School settings admin or super write insert" ON public.school_settings;
DROP POLICY IF EXISTS "School settings admin or super write update" ON public.school_settings;
DROP POLICY IF EXISTS "School settings admin or super write delete" ON public.school_settings;

CREATE POLICY "School settings admin or super write insert"
  ON public.school_settings
  FOR INSERT
  WITH CHECK (public.is_admin_or_super());

CREATE POLICY "School settings admin or super write update"
  ON public.school_settings
  FOR UPDATE
  USING (public.is_admin_or_super())
  WITH CHECK (public.is_admin_or_super());

CREATE POLICY "School settings admin or super write delete"
  ON public.school_settings
  FOR DELETE
  USING (public.is_admin_or_super());

-- 4. Tabel Absensi QR Harian Murid (terpisah dari student_attendances per mata pelajaran)
CREATE TABLE IF NOT EXISTS public.student_qr_attendances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  classroom_id uuid REFERENCES public.classrooms(id) ON DELETE SET NULL,
  academic_year_id uuid REFERENCES public.academic_years(id) ON DELETE SET NULL,
  attendance_date date NOT NULL,
  check_in_at timestamptz,
  check_in_status text CHECK (check_in_status IN ('on_time', 'late')),
  check_in_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  check_out_at timestamptz,
  check_out_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_qr_attendances_student_date_key UNIQUE (student_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_student_qr_attendances_date
  ON public.student_qr_attendances (attendance_date DESC);

CREATE INDEX IF NOT EXISTS idx_student_qr_attendances_classroom_date
  ON public.student_qr_attendances (classroom_id, attendance_date DESC);

CREATE INDEX IF NOT EXISTS idx_student_qr_attendances_student_date
  ON public.student_qr_attendances (student_id, attendance_date DESC);

CREATE INDEX IF NOT EXISTS idx_student_qr_attendances_check_in_by
  ON public.student_qr_attendances (check_in_by);

CREATE INDEX IF NOT EXISTS idx_student_qr_attendances_check_out_by
  ON public.student_qr_attendances (check_out_by);

CREATE INDEX IF NOT EXISTS idx_student_qr_attendances_academic_year
  ON public.student_qr_attendances (academic_year_id);

DROP TRIGGER IF EXISTS trg_student_qr_attendances_updated_at ON public.student_qr_attendances;
CREATE TRIGGER trg_student_qr_attendances_updated_at
  BEFORE UPDATE ON public.student_qr_attendances
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.student_qr_attendances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "QR attendance select policy" ON public.student_qr_attendances;
DROP POLICY IF EXISTS "QR attendance insert policy" ON public.student_qr_attendances;
DROP POLICY IF EXISTS "QR attendance update policy" ON public.student_qr_attendances;
DROP POLICY IF EXISTS "QR attendance delete policy" ON public.student_qr_attendances;

CREATE POLICY "QR attendance select policy"
  ON public.student_qr_attendances
  FOR SELECT
  USING (
    public.is_admin_or_super()
    OR public.current_user_role() = 'guru'
    OR student_id IN (
      SELECT s.id
      FROM public.students s
      WHERE s.profile_id = auth.uid()
    )
    OR student_id IN (
      SELECT ps.student_id
      FROM public.parent_students ps
      JOIN public.parents p ON p.id = ps.parent_id
      WHERE p.profile_id = auth.uid()
    )
  );

CREATE POLICY "QR attendance insert policy"
  ON public.student_qr_attendances
  FOR INSERT
  WITH CHECK (
    public.is_admin_or_super()
    OR public.current_user_role() = 'guru'
  );

CREATE POLICY "QR attendance update policy"
  ON public.student_qr_attendances
  FOR UPDATE
  USING (
    public.is_admin_or_super()
    OR public.current_user_role() = 'guru'
  )
  WITH CHECK (
    public.is_admin_or_super()
    OR public.current_user_role() = 'guru'
  );

CREATE POLICY "QR attendance delete policy"
  ON public.student_qr_attendances
  FOR DELETE
  USING (public.is_admin_or_super());

COMMIT;
