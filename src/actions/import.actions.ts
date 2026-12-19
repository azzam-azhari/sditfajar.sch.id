'use server';

import type { Json } from '@/types/database.types';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { ActionResult } from '@/types/action.types';
import { revalidatePath } from 'next/cache';
import { randomInt } from 'crypto';
import { normalizePhone } from '@/lib/phone';
import { parseCsv } from '@/lib/csv';
import { parseExcelRows } from '@/lib/excel';
import {
  studentCsvRowSchema,
  teacherCsvRowSchema,
  parentCsvRowSchema,
  StudentCsvRow,
  TeacherCsvRow,
  ParentCsvRow,
} from '@/validations/import.schema';

export interface CsvValidationError {
  rowNumber: number;
  field?: string;
  message: string;
}

export interface CsvValidationResult<T> {
  isValid: boolean;
  totalRows: number;
  validRows: T[];
  errors: CsvValidationError[];
}

export type ImportCsvRow = StudentCsvRow | TeacherCsvRow | ParentCsvRow;

/** Batas satu kali import: cukup untuk satu angkatan/sekolah, mencegah payload raksasa. */
const MAX_IMPORT_ROWS = 1000;
const MAX_CSV_CHARS = 4 * 1024 * 1024; // ~4 MB teks
const MAX_EXCEL_BYTES = 5 * 1024 * 1024; // 5 MB untuk 1000 baris × 32 kolom
const EXCEL_HEADERS = {
  siswa: ['nis', 'name', 'gender', 'birth_place', 'birth_date'],
  // Guru menerima header baru `first_name` atau header lama `name`.
  guru: ['nuptk', 'email', 'phone'],
  wali_murid: ['parent_name', 'phone'],
} as const;
const IMPORT_TYPES = ['siswa', 'guru', 'wali_murid'] as const;

/** Admin dan super admin boleh import murid, guru, dan wali murid. */
async function requireImportAccess(): Promise<{ userId: string }> {
  const { user } = await requireRole(['admin', 'super_admin']);
  return { userId: user.id };
}

function importLimitError(type: unknown, rowCount: number): ActionResult<never> | null {
  if (!IMPORT_TYPES.includes(type as (typeof IMPORT_TYPES)[number])) {
    return { success: false, error: 'Jenis import tidak valid.', code: 'VALIDATION_ERROR' };
  }
  if (rowCount > MAX_IMPORT_ROWS) {
    return {
      success: false,
      error: `Maksimal ${MAX_IMPORT_ROWS} baris per import. Pecah berkas menjadi beberapa bagian.`,
      code: 'VALIDATION_ERROR',
    };
  }
  return null;
}

async function queryExistingSet(
  adminClient: ReturnType<typeof createAdminClient>,
  values: string[],
  fetcher: (chunk: string[]) => Promise<string[]>
): Promise<Set<string>> {
  const unique = Array.from(new Set(values.filter(Boolean)));
  const found = new Set<string>();
  for (let i = 0; i < unique.length; i += 200) {
    const hits = await fetcher(unique.slice(i, i + 200));
    for (const h of hits) found.add(h);
  }
  return found;
}

/**
 * 1. PARSE & VALIDASI BARIS DEMI BARIS CSV
 */
export async function validateCsvDataAction(
  type: 'siswa' | 'guru' | 'wali_murid',
  csvText: string
): Promise<ActionResult<CsvValidationResult<ImportCsvRow>>> {
  await requireImportAccess();
  if (typeof csvText !== 'string' || csvText.length > MAX_CSV_CHARS) {
    return { success: false, error: 'Berkas CSV terlalu besar (maksimal 4 MB).', code: 'VALIDATION_ERROR' };
  }

  const { rows } = parseCsv(csvText);
  const limitError = importLimitError(type, rows.length);
  if (limitError) return limitError;
  return validateRows(type, rows);
}

/** Excel (.xlsx) murid/guru/wali murid: diurai di server, lalu divalidasi dengan logika yang sama dengan CSV. */
export async function validateExcelAction(
  type: 'siswa' | 'guru' | 'wali_murid',
  formData: FormData
): Promise<ActionResult<CsvValidationResult<ImportCsvRow>>> {
  const headers = EXCEL_HEADERS[type as keyof typeof EXCEL_HEADERS];
  if (!headers) return { success: false, error: 'Jenis import tidak valid.', code: 'VALIDATION_ERROR' };
  await requireImportAccess();

  const file = formData.get('file');
  if (!(file instanceof File) || !file.name.toLowerCase().endsWith('.xlsx')) {
    return { success: false, error: 'Pilih berkas Excel berekstensi .xlsx.', code: 'VALIDATION_ERROR' };
  }
  if (file.size > MAX_EXCEL_BYTES) {
    return { success: false, error: 'Ukuran berkas Excel maksimal 5 MB.', code: 'VALIDATION_ERROR' };
  }

  let rows: Record<string, string>[];
  try {
    rows = await parseExcelRows(await file.arrayBuffer(), [...headers]);
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : 'Berkas Excel tidak dapat dibaca.',
      code: 'VALIDATION_ERROR',
    };
  }

  if (type === 'guru' && rows.length > 0) {
    const keys = Object.keys(rows[0]);
    if (!keys.includes('first_name') && !keys.includes('name')) {
      return {
        success: false,
        error: 'Kolom wajib tidak ditemukan di baris pertama: first_name (atau name). Gunakan template terbaru.',
        code: 'VALIDATION_ERROR',
      };
    }
  }

  const limitError = importLimitError(type, rows.length);
  if (limitError) return limitError;
  return validateRows(type, rows);
}

async function validateRows(
  type: 'siswa' | 'guru' | 'wali_murid',
  rows: Record<string, string>[]
): Promise<ActionResult<CsvValidationResult<ImportCsvRow>>> {
  if (rows.length === 0) {
    return {
      success: false,
      error: 'Berkas kosong atau tidak memiliki baris data.',
      code: 'VALIDATION_ERROR',
    };
  }

  const errors: CsvValidationError[] = [];
  const validRows: ImportCsvRow[] = [];
  const adminClient = createAdminClient();

  if (type === 'siswa') {
    const parsedEntries: { rowNum: number; data: StudentCsvRow }[] = [];
    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const parsed = studentCsvRowSchema.safeParse(rows[i]);
      if (!parsed.success) {
        parsed.error.issues.forEach((issue) => {
          errors.push({ rowNumber: rowNum, field: issue.path.join('.'), message: issue.message });
        });
        continue;
      }
      parsedEntries.push({ rowNum, data: parsed.data });
    }

    const nisValues = parsedEntries.map((e) => e.data.nis);
    const nisnValues = parsedEntries.map((e) => e.data.nisn ?? '').filter(Boolean);
    const nikValues = parsedEntries.map((e) => e.data.nik ?? '').filter(Boolean);
    const loginValues = parsedEntries.map((e) => e.data.username ?? e.data.nis);

    const [
      { data: activeClassrooms },
      existingNis,
      existingNisn,
      existingNik,
      existingLogin,
    ] = await Promise.all([
      adminClient
        .from('classrooms')
        .select('name, academic_years!inner(is_active)')
        .eq('academic_years.is_active', true),
      queryExistingSet(adminClient, nisValues, async (chunk) => {
        const { data } = await adminClient.from('students').select('nis').in('nis', chunk);
        return (data ?? []).map((r) => r.nis);
      }),
      queryExistingSet(adminClient, nisnValues, async (chunk) => {
        const { data } = await adminClient.from('students').select('nisn').in('nisn', chunk);
        return (data ?? []).map((r) => r.nisn ?? '').filter(Boolean);
      }),
      queryExistingSet(adminClient, nikValues, async (chunk) => {
        const { data } = await adminClient.from('student_personal_data').select('nik').in('nik', chunk);
        return (data ?? []).map((r) => r.nik ?? '').filter(Boolean);
      }),
      queryExistingSet(adminClient, [...loginValues, ...nisValues], async (chunk) => {
        const { data } = await adminClient.from('profiles').select('login_identifier').in('login_identifier', chunk);
        return (data ?? []).map((r) => r.login_identifier.toLowerCase());
      }),
    ]);

    const classroomCount = new Map<string, number>();
    for (const c of activeClassrooms ?? []) {
      const key = c.name.trim().toLowerCase();
      classroomCount.set(key, (classroomCount.get(key) ?? 0) + 1);
    }

    const seenNis = new Set<string>();
    const seenNisn = new Set<string>();
    const seenNik = new Set<string>();
    const seenLogin = new Set<string>();

    for (const { rowNum, data } of parsedEntries) {
      const classroomName = (data.classroom_name ?? '').trim();
      if (classroomName && classroomCount.get(classroomName.toLowerCase()) !== 1) {
        errors.push({
          rowNumber: rowNum,
          field: 'classroom_name',
          message: `Rombel '${classroomName}' tidak ditemukan pada tahun ajaran aktif.`,
        });
        continue;
      }

      if (seenNis.has(data.nis)) {
        errors.push({ rowNumber: rowNum, field: 'nis', message: `Duplikasi NIS '${data.nis}' di dalam berkas.` });
        continue;
      }
      if (existingNis.has(data.nis) || existingLogin.has(data.nis.toLowerCase())) {
        errors.push({ rowNumber: rowNum, field: 'nis', message: `NIS '${data.nis}' sudah terdaftar di sistem.` });
        continue;
      }

      const loginId = (data.username ?? data.nis).toLowerCase();
      if (data.username && (seenLogin.has(loginId) || existingLogin.has(loginId))) {
        errors.push({
          rowNumber: rowNum,
          field: 'username',
          message: seenLogin.has(loginId)
            ? `Duplikasi username '${data.username}' di dalam berkas.`
            : `Username '${data.username}' sudah dipakai akun lain.`,
        });
        continue;
      }

      if (data.nisn && (seenNisn.has(data.nisn) || existingNisn.has(data.nisn))) {
        errors.push({
          rowNumber: rowNum,
          field: 'nisn',
          message: seenNisn.has(data.nisn)
            ? `Duplikasi NISN '${data.nisn}' di dalam berkas.`
            : `NISN '${data.nisn}' sudah terdaftar di sistem.`,
        });
        continue;
      }

      if (data.nik && (seenNik.has(data.nik) || existingNik.has(data.nik))) {
        errors.push({
          rowNumber: rowNum,
          field: 'nik',
          message: seenNik.has(data.nik)
            ? `Duplikasi NIK '${data.nik}' di dalam berkas.`
            : `NIK '${data.nik}' sudah terdaftar di sistem.`,
        });
        continue;
      }

      seenNis.add(data.nis);
      seenLogin.add(loginId);
      if (data.nisn) seenNisn.add(data.nisn);
      if (data.nik) seenNik.add(data.nik);
      validRows.push(data);
    }
  } else if (type === 'guru') {
    const parsedEntries: { rowNum: number; data: TeacherCsvRow }[] = [];
    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const parsed = teacherCsvRowSchema.safeParse(rows[i]);
      if (!parsed.success) {
        parsed.error.issues.forEach((issue) => {
          errors.push({ rowNumber: rowNum, field: issue.path.join('.'), message: issue.message });
        });
        continue;
      }
      parsedEntries.push({ rowNum, data: parsed.data });
    }

    const nuptkValues = parsedEntries.map((e) => e.data.nuptk);
    const emailValues = parsedEntries.map((e) => e.data.email.toLowerCase());
    const niyValues = parsedEntries.map((e) => e.data.niy ?? '').filter(Boolean);
    const nikValues = parsedEntries.map((e) => e.data.nik ?? '').filter(Boolean);
    const usernameValues = parsedEntries.map((e) => e.data.username ?? '').filter(Boolean);

    const [
      existingNuptk,
      existingEmail,
      existingNiy,
      existingNik,
      existingLogin,
      existingStudentNis,
    ] = await Promise.all([
      queryExistingSet(adminClient, nuptkValues, async (chunk) => {
        const { data } = await adminClient.from('teachers').select('nuptk').in('nuptk', chunk);
        return (data ?? []).map((r) => r.nuptk);
      }),
      queryExistingSet(adminClient, emailValues, async (chunk) => {
        const { data } = await adminClient.from('profiles').select('email').in('email', chunk);
        return (data ?? []).map((r) => (r.email ?? '').toLowerCase()).filter(Boolean);
      }),
      queryExistingSet(adminClient, niyValues, async (chunk) => {
        const { data } = await adminClient.from('teachers').select('niy').in('niy', chunk);
        return (data ?? []).map((r) => r.niy ?? '').filter(Boolean);
      }),
      queryExistingSet(adminClient, nikValues, async (chunk) => {
        const { data } = await adminClient.from('teacher_personal_data').select('nik').in('nik', chunk);
        return (data ?? []).map((r) => r.nik ?? '').filter(Boolean);
      }),
      queryExistingSet(adminClient, [...usernameValues, ...emailValues], async (chunk) => {
        const { data } = await adminClient.from('profiles').select('login_identifier').in('login_identifier', chunk);
        return (data ?? []).map((r) => r.login_identifier.toLowerCase());
      }),
      queryExistingSet(adminClient, usernameValues, async (chunk) => {
        const { data } = await adminClient.from('students').select('nis').in('nis', chunk);
        return (data ?? []).map((r) => r.nis.toLowerCase());
      }),
    ]);

    const seenNuptk = new Set<string>();
    const seenEmail = new Set<string>();
    const seenNiy = new Set<string>();
    const seenNik = new Set<string>();
    const seenLogin = new Set<string>();

    for (const { rowNum, data } of parsedEntries) {
      const email = data.email.toLowerCase();
      const loginId = (data.username ?? email).toLowerCase();

      if (seenNuptk.has(data.nuptk) || existingNuptk.has(data.nuptk)) {
        errors.push({
          rowNumber: rowNum,
          field: 'nuptk',
          message: seenNuptk.has(data.nuptk)
            ? `Duplikasi NUPTK '${data.nuptk}' di dalam berkas.`
            : `NUPTK '${data.nuptk}' sudah terdaftar pada sistem.`,
        });
        continue;
      }

      if (seenEmail.has(email) || existingEmail.has(email)) {
        errors.push({
          rowNumber: rowNum,
          field: 'email',
          message: seenEmail.has(email)
            ? `Duplikasi Email '${data.email}' di dalam berkas.`
            : `Email '${data.email}' sudah terdaftar pada sistem.`,
        });
        continue;
      }

      if (
        data.username &&
        (seenLogin.has(loginId) || existingLogin.has(loginId) || existingStudentNis.has(loginId))
      ) {
        errors.push({
          rowNumber: rowNum,
          field: 'username',
          message: seenLogin.has(loginId)
            ? `Duplikasi username '${data.username}' di dalam berkas.`
            : `Username '${data.username}' sudah dipakai akun lain.`,
        });
        continue;
      }

      if (data.niy && (seenNiy.has(data.niy) || existingNiy.has(data.niy))) {
        errors.push({
          rowNumber: rowNum,
          field: 'niy',
          message: seenNiy.has(data.niy)
            ? `Duplikasi NIY '${data.niy}' di dalam berkas.`
            : `NIY '${data.niy}' sudah terdaftar pada guru lain.`,
        });
        continue;
      }

      if (data.nik && (seenNik.has(data.nik) || existingNik.has(data.nik))) {
        errors.push({
          rowNumber: rowNum,
          field: 'nik',
          message: seenNik.has(data.nik)
            ? `Duplikasi NIK '${data.nik}' di dalam berkas.`
            : `NIK '${data.nik}' sudah terdaftar pada guru lain.`,
        });
        continue;
      }

      seenNuptk.add(data.nuptk);
      seenEmail.add(email);
      seenLogin.add(loginId);
      if (data.niy) seenNiy.add(data.niy);
      if (data.nik) seenNik.add(data.nik);
      validRows.push(data);
    }
  } else if (type === 'wali_murid') {
    const parsedEntries: { rowNum: number; data: ParentCsvRow }[] = [];
    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const parsed = parentCsvRowSchema.safeParse(rows[i]);
      if (!parsed.success) {
        parsed.error.issues.forEach((issue) => {
          errors.push({ rowNumber: rowNum, field: issue.path.join('.'), message: issue.message });
        });
        continue;
      }
      parsedEntries.push({ rowNum, data: parsed.data });
    }

    const phones = parsedEntries.map((e) => normalizePhone(e.data.phone)).filter(Boolean);
    const usernameValues = parsedEntries.map((e) => e.data.username ?? '').filter(Boolean);
    const emailValues = parsedEntries.map((e) => e.data.email?.toLowerCase() ?? '').filter(Boolean);
    const nikValues = parsedEntries.map((e) => e.data.nik ?? '').filter(Boolean);
    const studentNisValues = parsedEntries.map((e) => e.data.student_nis?.trim() ?? '').filter(Boolean);

    const [
      registeredPhones,
      existingLogin,
      existingEmail,
      existingNik,
      existingStudents,
      existingStudentNisAsUsername,
    ] = await Promise.all([
      queryExistingSet(adminClient, phones, async (chunk) => {
        const { data } = await adminClient
          .from('profiles')
          .select('login_identifier, phone')
          .eq('role', 'wali_murid')
          .or(`login_identifier.in.(${chunk.join(',')}),phone.in.(${chunk.join(',')})`);
        const out: string[] = [];
        for (const p of data ?? []) {
          if (p.login_identifier) out.push(p.login_identifier);
          if (p.phone) out.push(p.phone);
        }
        return out;
      }),
      queryExistingSet(adminClient, usernameValues, async (chunk) => {
        const { data } = await adminClient.from('profiles').select('login_identifier').in('login_identifier', chunk);
        return (data ?? []).map((r) => r.login_identifier.toLowerCase());
      }),
      queryExistingSet(adminClient, emailValues, async (chunk) => {
        const { data } = await adminClient.from('profiles').select('email').in('email', chunk);
        return (data ?? []).map((r) => (r.email ?? '').toLowerCase()).filter(Boolean);
      }),
      queryExistingSet(adminClient, nikValues, async (chunk) => {
        const { data } = await adminClient.from('parent_personal_data').select('nik').in('nik', chunk);
        return (data ?? []).map((r) => r.nik ?? '').filter(Boolean);
      }),
      queryExistingSet(adminClient, studentNisValues, async (chunk) => {
        const { data } = await adminClient.from('students').select('nis').in('nis', chunk);
        return (data ?? []).map((r) => r.nis);
      }),
      queryExistingSet(adminClient, usernameValues, async (chunk) => {
        const { data } = await adminClient.from('students').select('nis').in('nis', chunk);
        return (data ?? []).map((r) => r.nis.toLowerCase());
      }),
    ]);

    const seenPhones = new Set<string>();
    const seenUsername = new Set<string>();
    const seenEmail = new Set<string>();
    const seenNik = new Set<string>();

    for (const { rowNum, data } of parsedEntries) {
      const phone = normalizePhone(data.phone);
      const nis = data.student_nis?.trim() ?? '';
      const isNewCandidate = !registeredPhones.has(phone) && !seenPhones.has(phone);

      if (!nis && (registeredPhones.has(phone) || seenPhones.has(phone))) {
        errors.push({
          rowNumber: rowNum,
          field: 'phone',
          message: registeredPhones.has(phone)
            ? `Nomor '${phone}' sudah terdaftar sebagai wali murid.`
            : `Nomor '${phone}' muncul lebih dari sekali di berkas.`,
        });
        continue;
      }

      if (isNewCandidate) {
        if (
          data.username &&
          (seenUsername.has(data.username) ||
            existingLogin.has(data.username) ||
            existingStudentNisAsUsername.has(data.username))
        ) {
          errors.push({
            rowNumber: rowNum,
            field: 'username',
            message: seenUsername.has(data.username)
              ? `Duplikasi username '${data.username}' di dalam berkas.`
              : `Username '${data.username}' sudah dipakai akun lain.`,
          });
          continue;
        }

        const email = data.email?.toLowerCase() ?? '';
        if (email && (seenEmail.has(email) || existingEmail.has(email))) {
          errors.push({
            rowNumber: rowNum,
            field: 'email',
            message: seenEmail.has(email)
              ? `Duplikasi Email '${data.email}' di dalam berkas.`
              : `Email '${data.email}' sudah terdaftar pada sistem.`,
          });
          continue;
        }

        if (data.nik && (seenNik.has(data.nik) || existingNik.has(data.nik))) {
          errors.push({
            rowNumber: rowNum,
            field: 'nik',
            message: seenNik.has(data.nik)
              ? `Duplikasi NIK '${data.nik}' di dalam berkas.`
              : `NIK '${data.nik}' sudah terdaftar pada wali murid lain.`,
          });
          continue;
        }
      }

      if (nis && !existingStudents.has(nis)) {
        errors.push({
          rowNumber: rowNum,
          field: 'student_nis',
          message: `Siswa dengan NIS '${nis}' tidak ditemukan di database.`,
        });
        continue;
      }

      if (isNewCandidate) {
        seenPhones.add(phone);
        if (data.username) seenUsername.add(data.username);
        if (data.email) seenEmail.add(data.email.toLowerCase());
        if (data.nik) seenNik.add(data.nik);
      }
      validRows.push(data);
    }
  }

  const isValid = errors.length === 0;

  return {
    success: true,
    data: {
      isValid,
      totalRows: rows.length,
      validRows,
      errors,
    },
  };
}

export interface ImportedCredential {
  name: string;
  login: string;
  initialPassword: string;
}

function randomPassword(prefix: string): string {
  return `${prefix}${randomInt(100000, 1000000)}!`;
}

/**
 * Komit import secara atomik:
 * 1. Validasi ulang seluruh baris di server (data dari client tidak dipercaya).
 * 2. Buat akun auth.users (tidak bisa ikut transaksi database).
 * 3. Seluruh data domain + *_personal_data disimpan oleh RPC import_csv_batch dalam satu transaksi.
 * 4. Jika langkah 3 gagal, akun auth yang sudah dibuat dihapus kembali.
 */
export async function commitCsvBatchAction(
  type: 'siswa' | 'guru' | 'wali_murid',
  rows: ImportCsvRow[]
): Promise<ActionResult<{ batchId: string; successCount: number; credentials: ImportedCredential[] }>> {
  const access = await requireImportAccess();

  if (!Array.isArray(rows) || rows.length === 0) {
    return { success: false, error: 'Tidak ada data valid yang dapat dieksekusi.', code: 'VALIDATION_ERROR' };
  }
  const limitError = importLimitError(type, rows.length);
  if (limitError) return limitError;

  // 1. Validasi ulang di server
  const schema =
    type === 'siswa' ? studentCsvRowSchema : type === 'guru' ? teacherCsvRowSchema : parentCsvRowSchema;
  const parsedRows: ImportCsvRow[] = [];
  for (let i = 0; i < rows.length; i++) {
    const parsed = schema.safeParse(rows[i]);
    if (!parsed.success) {
      return {
        success: false,
        error: `Baris ${i + 1} tidak valid: ${parsed.error.issues[0]?.message ?? 'format tidak sesuai'}`,
        code: 'VALIDATION_ERROR',
      };
    }
    parsedRows.push(parsed.data);
  }

  const adminClient = createAdminClient();
  const createdUserIds: string[] = [];
  const credentials: ImportedCredential[] = [];
  const rpcRows: Record<string, unknown>[] = [];

  const createAuthUser = async (email: string, password: string, metadata: Record<string, string>) => {
    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: metadata,
    });
    if (error || !data.user) throw new Error(`Gagal membuat akun ${email}: ${error?.message ?? 'tidak diketahui'}`);
    createdUserIds.push(data.user.id);
    return data.user.id;
  };

  try {
    // 2. Buat akun auth untuk setiap entitas baru
    if (type === 'siswa') {
      for (const row of parsedRows as StudentCsvRow[]) {
        const password = `${row.birth_place.toLowerCase().replace(/[^a-z0-9]/g, '')}${row.birth_date.split('-').reverse().join('')}`;
        const email = `${row.nis}@siswa.sdit-fajar.sch.id`;
        const loginIdentifier = row.username ?? row.nis;
        const profileId = await createAuthUser(email, password, {
          name: row.name,
          role: 'murid',
          login_identifier: loginIdentifier,
        });
        rpcRows.push({ ...row, profile_id: profileId, email, login_identifier: loginIdentifier });
        credentials.push({ name: row.name, login: loginIdentifier, initialPassword: password });
      }
    } else if (type === 'guru') {
      for (const row of parsedRows as TeacherCsvRow[]) {
        const password = randomPassword('FajarGuru');
        const email = row.email.toLowerCase();
        const loginIdentifier = row.username ?? email;
        const profileId = await createAuthUser(email, password, {
          name: row.name,
          role: 'guru',
          login_identifier: loginIdentifier,
        });
        rpcRows.push({
          ...row,
          email,
          login_identifier: loginIdentifier,
          phone: normalizePhone(row.phone),
          emergency_contact_phone: row.emergency_contact_phone
            ? normalizePhone(row.emergency_contact_phone)
            : null,
          profile_id: profileId,
        });
        credentials.push({ name: row.name, login: loginIdentifier, initialPassword: password });
      }
    } else {
      const profileByPhone = new Map<string, { id: string; isNew: boolean }>();

      const phones = Array.from(new Set((parsedRows as ParentCsvRow[]).map((row) => normalizePhone(row.phone))));
      const existingByPhone = new Map<string, string>();
      for (let i = 0; i < phones.length; i += 200) {
        const chunk = phones.slice(i, i + 200);
        const { data, error } = await adminClient
          .from('profiles')
          .select('id, login_identifier, phone')
          .eq('role', 'wali_murid')
          .or(`login_identifier.in.(${chunk.join(',')}),phone.in.(${chunk.join(',')})`);
        if (error) throw new Error(`Gagal memeriksa akun wali: ${error.message}`);
        for (const p of data ?? []) {
          if (p.phone) existingByPhone.set(p.phone, p.id);
          if (p.login_identifier) existingByPhone.set(p.login_identifier, p.id);
        }
      }

      for (const row of parsedRows as ParentCsvRow[]) {
        const phone = normalizePhone(row.phone);
        const loginIdentifier = row.username ?? phone;
        const email = row.email ? row.email.toLowerCase() : `${phone}@wali.sdit-fajar.sch.id`;
        let entry = profileByPhone.get(phone);
        if (!entry) {
          const existingId = existingByPhone.get(phone);
          if (existingId) {
            entry = { id: existingId, isNew: false };
          } else {
            const password = randomPassword('WaliFajar');
            const id = await createAuthUser(email, password, {
              name: row.parent_name,
              role: 'wali_murid',
              login_identifier: loginIdentifier,
            });
            entry = { id, isNew: true };
            credentials.push({ name: row.parent_name, login: loginIdentifier, initialPassword: password });
          }
          profileByPhone.set(phone, entry);
        }
        rpcRows.push({
          ...row,
          phone,
          alternate_phone: row.alternate_phone ? normalizePhone(row.alternate_phone) : null,
          email,
          login_identifier: loginIdentifier,
          profile_id: entry.id,
          is_new: entry.isNew,
        });
      }
    }

    // 3. Simpan seluruh data domain dalam satu transaksi database
    const { data: batchId, error: rpcError } = await adminClient.rpc('import_csv_batch', {
      p_type: type,
      p_actor: access.userId,
      p_rows: rpcRows as Json,
    });
    if (rpcError) throw new Error(rpcError.message);

    revalidatePath('/dashboard/super-admin/import');
    revalidatePath('/dashboard/super-admin/users');
    revalidatePath('/dashboard/admin/siswa');
    revalidatePath('/dashboard/admin/guru');
    revalidatePath('/dashboard/admin/wali-murid');

    return {
      success: true,
      data: { batchId: String(batchId), successCount: parsedRows.length, credentials },
      message: `Berhasil mengimpor ${parsedRows.length} baris data ${type}.`,
    };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Kesalahan server';
    // 4. Rollback akun auth yang sempat dibuat
    const leftover: string[] = [];
    for (const id of createdUserIds) {
      const { error } = await adminClient.auth.admin.deleteUser(id);
      if (error) leftover.push(id);
    }
    if (leftover.length > 0) {
      console.error('[Import] Akun auth gagal di-rollback, hapus manual:', leftover);
    }

    return {
      success: false,
      error:
        `Import dibatalkan, tidak ada data yang disimpan: ${errorMessage}` +
        (leftover.length > 0 ? ` (${leftover.length} akun auth gagal dihapus, lihat log server)` : ''),
      code: 'SERVER_ERROR',
    };
  }
}
