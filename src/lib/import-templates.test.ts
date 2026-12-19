import { describe, expect, it } from 'vitest';
import { parseExcelRows } from '@/lib/excel';
import {
  PARENT_TEMPLATE_COLUMNS,
  STUDENT_TEMPLATE_COLUMNS,
  TEACHER_TEMPLATE_COLUMNS,
  buildParentWorkbook,
  buildStudentWorkbook,
  buildTeacherWorkbook,
} from '@/lib/import-templates';
import {
  parentCsvRowSchema,
  studentCsvRowSchema,
  teacherCsvRowSchema,
} from '@/validations/import.schema';

describe('Excel import templates v2.0 round-trip', () => {
  it('teacher workbook contains all 31 columns and all sample rows pass validation', async () => {
    expect(TEACHER_TEMPLATE_COLUMNS).toHaveLength(31);
    const buffer = await buildTeacherWorkbook();
    const rows = await parseExcelRows(
      buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer,
      ['nuptk', 'first_name', 'email', 'phone']
    );
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      const parsed = teacherCsvRowSchema.safeParse(row);
      expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true);
    }
  });

  it('student workbook contains all 32 columns with active classrooms and sample rows pass validation', async () => {
    expect(STUDENT_TEMPLATE_COLUMNS).toHaveLength(32);
    const buffer = await buildStudentWorkbook(['Kelas 1', 'Kelas 2', 'Kelas 3']);
    const rows = await parseExcelRows(
      buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer,
      ['nis', 'name', 'gender', 'birth_place', 'birth_date']
    );
    expect(rows).toHaveLength(2);
    expect(rows[0].classroom_name).toBe('Kelas 1');
    expect(rows[1].classroom_name).toBe('Kelas 2');
    for (const row of rows) {
      const parsed = studentCsvRowSchema.safeParse(row);
      expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true);
    }
  });

  it('parent workbook contains all 20 columns and all sample rows pass validation', async () => {
    expect(PARENT_TEMPLATE_COLUMNS).toHaveLength(20);
    const buffer = await buildParentWorkbook();
    const rows = await parseExcelRows(
      buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer,
      ['parent_name', 'phone']
    );
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      const parsed = parentCsvRowSchema.safeParse(row);
      expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true);
    }
  });
});
