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
const MAX_CSV_CHARS = 2 * 1024 * 1024; // ~2 MB teks
const MAX_EXCEL_BYTES = 1024 * 1024; // batas bawaan body Server Action
const EXCEL_HEADERS = {
  siswa: ['nis', 'name', 'gender', 'birth_place', 'birth_date'], // address & classroom_name opsional
  guru: ['nuptk', 'name', 'email', 'phone'],
  wali_murid: ['parent_name', 'phone'], // email, occupation, address opsional; anak ditautkan manual di dashboard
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
      error: `Maksimal ${MAX_IMPORT_ROWS} baris per import. Pecah berkas CSV menjadi beberapa bagian.`,
      code: 'VALIDATION_ERROR',
    };
  }
  return null;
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
    return { success: false, error: 'Berkas CSV terlalu besar (maksimal 2 MB).', code: 'VALIDATION_ERROR' };
  }

  const { rows } = parseCsv(csvText);
  const limitError = importLimitError(type, rows.length);
  if (limitError) return limitError;
  return validateRows(type, rows);
}

/** Excel (.xlsx) murid/guru: diurai di server, lalu divalidasi dengan logika yang sama dengan CSV. */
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
    return { success: false, error: 'Ukuran berkas Excel maksimal 1 MB.', code: 'VALIDATION_ERROR' };
  }

  let rows: Record<string, string>[];
  try {
    rows = await parseExcelRows(await file.arrayBuffer(), [...headers]);
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : 'Berkas Excel tidak dapat dibaca.', code: 'VALIDATION_ERROR' };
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
    const seenNis = new Set<string>();
    // Rombel hanya boleh dari tahun ajaran aktif (nama rombel hanya unik per tahun ajaran).
    const { data: activeClassrooms } = await adminClient
      .from('classrooms')
      .select('name, academic_years!inner(is_active)')
      .eq('academic_years.is_active', true);
    const classroomCount = new Map<string, number>();
    for (const c of activeClassrooms ?? []) {
      const key = c.name.trim().toLowerCase();
      classroomCount.set(key, (classroomCount.get(key) ?? 0) + 1);
    }

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2; // header baris 1
      const row = rows[i];

      const parsed = studentCsvRowSchema.safeParse(row);
      if (!parsed.success) {
        parsed.error.issues.forEach((issue) => {
          errors.push({
            rowNumber: rowNum,
            field: issue.path.join('.'),
            message: issue.message,
          });
        });
        continue;
      }

      const classroomName = (parsed.data.classroom_name ?? '').trim();
      if (classroomName && classroomCount.get(classroomName.toLowerCase()) !== 1) {
        errors.push({
          rowNumber: rowNum,
          field: 'classroom_name',
          message: `Rombel '${classroomName}' tidak ditemukan pada tahun ajaran aktif.`,
        });
        continue;
      }

      if (seenNis.has(parsed.data.nis)) {
        errors.push({
          rowNumber: rowNum,
          field: 'nis',
          message: `Duplikasi NIS '${parsed.data.nis}' terdeteksi di dalam berkas CSV.`,
        });
        continue;
      }
      seenNis.add(parsed.data.nis);

      // Cek apakah NIS sudah ada di database
      const { data: existing } = await adminClient
        .from('students')
        .select('id')
        .eq('nis', parsed.data.nis)
        .maybeSingle();

      if (existing) {
        errors.push({
          rowNumber: rowNum,
          field: 'nis',
          message: `NIS '${parsed.data.nis}' sudah terdaftar pada database sistem.`,
        });
        continue;
      }

      validRows.push(parsed.data);
    }
  } else if (type === 'guru') {
    const seenNuptk = new Set<string>();
    const seenEmail = new Set<string>();

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const row = rows[i];

      const parsed = teacherCsvRowSchema.safeParse(row);
      if (!parsed.success) {
        parsed.error.issues.forEach((issue) => {
          errors.push({
            rowNumber: rowNum,
            field: issue.path.join('.'),
            message: issue.message,
          });
        });
        continue;
      }

      if (seenNuptk.has(parsed.data.nuptk)) {
        errors.push({
          rowNumber: rowNum,
          field: 'nuptk',
          message: `Duplikasi NUPTK '${parsed.data.nuptk}' terdeteksi di dalam berkas CSV.`,
        });
        continue;
      }
      seenNuptk.add(parsed.data.nuptk);

      if (seenEmail.has(parsed.data.email.toLowerCase())) {
        errors.push({
          rowNumber: rowNum,
          field: 'email',
          message: `Duplikasi Email '${parsed.data.email}' terdeteksi di dalam berkas CSV.`,
        });
        continue;
      }
      seenEmail.add(parsed.data.email.toLowerCase());

      // Cek apakah email sudah terdaftar
      const { data: existingProfile } = await adminClient
        .from('profiles')
        .select('id')
        .eq('email', parsed.data.email.toLowerCase())
        .maybeSingle();

      if (existingProfile) {
        errors.push({
          rowNumber: rowNum,
          field: 'email',
          message: `Email '${parsed.data.email}' sudah terdaftar pada sistem.`,
        });
        continue;
      }

      // Cek apakah NUPTK sudah dipakai guru lain
      const { data: existingTeacher } = await adminClient
        .from('teachers')
        .select('id')
        .eq('nuptk', parsed.data.nuptk)
        .maybeSingle();

      if (existingTeacher) {
        errors.push({
          rowNumber: rowNum,
          field: 'nuptk',
          message: `NUPTK '${parsed.data.nuptk}' sudah terdaftar pada sistem.`,
        });
        continue;
      }

      validRows.push(parsed.data);
    }
  } else if (type === 'wali_murid') {
    // Tanpa student_nis = hanya membuat akun wali: nomor HP yang sudah terdaftar tidak boleh dipakai lagi.
    const phones = Array.from(new Set(rows.map((r) => normalizePhone(r.phone ?? '')).filter(Boolean)));
    const registered = new Set<string>();
    for (let i = 0; i < phones.length; i += 200) {
      const { data } = await adminClient
        .from('profiles')
        .select('login_identifier')
        .eq('role', 'wali_murid')
        .in('login_identifier', phones.slice(i, i + 200));
      for (const p of data ?? []) registered.add(p.login_identifier);
    }
    const seenPhones = new Set<string>();

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const row = rows[i];

      const parsed = parentCsvRowSchema.safeParse(row);
      if (!parsed.success) {
        parsed.error.issues.forEach((issue) => {
          errors.push({
            rowNumber: rowNum,
            field: issue.path.join('.'),
            message: issue.message,
          });
        });
        continue;
      }

      const nis = parsed.data.student_nis?.trim();
      if (!nis) {
        const phone = normalizePhone(parsed.data.phone);
        if (registered.has(phone) || seenPhones.has(phone)) {
          errors.push({
            rowNumber: rowNum,
            field: 'phone',
            message: registered.has(phone)
              ? `Nomor '${phone}' sudah terdaftar sebagai wali murid.`
              : `Nomor '${phone}' muncul lebih dari sekali di berkas.`,
          });
          continue;
        }
        seenPhones.add(phone);
        validRows.push(parsed.data);
        continue;
      }

      // Verifikasi foreign key: pastikan NIS siswa yang ditautkan ada di database
      const { data: student } = await adminClient.from('students').select('id').eq('nis', nis).maybeSingle();

      if (!student) {
        errors.push({
          rowNumber: rowNum,
          field: 'student_nis',
          message: `Siswa dengan NIS '${nis}' tidak ditemukan di database.`,
        });
        continue;
      }

      validRows.push(parsed.data);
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
 * Komit import CSV secara atomik:
 * 1. Validasi ulang seluruh baris di server (data dari client tidak dipercaya).
 * 2. Buat akun auth.users (tidak bisa ikut transaksi database).
 * 3. Seluruh data domain disimpan oleh RPC import_csv_batch dalam satu transaksi.
 * 4. Jika langkah 3 gagal, akun auth yang sudah dibuat dihapus kembali.
 * Kata sandi awal dikembalikan sekali ke super admin untuk dibagikan.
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
        const profileId = await createAuthUser(email, password, { name: row.name, role: 'murid', login_identifier: row.nis });
        rpcRows.push({ ...row, profile_id: profileId, email });
        credentials.push({ name: row.name, login: row.nis, initialPassword: password });
      }
    } else if (type === 'guru') {
      for (const row of parsedRows as TeacherCsvRow[]) {
        const password = randomPassword('FajarGuru');
        const email = row.email.toLowerCase();
        const profileId = await createAuthUser(email, password, { name: row.name, role: 'guru', login_identifier: email });
        rpcRows.push({ ...row, email, phone: normalizePhone(row.phone), profile_id: profileId });
        credentials.push({ name: row.name, login: email, initialPassword: password });
      }
    } else {
      const profileByPhone = new Map<string, { id: string; isNew: boolean }>();

      // Cek akun wali yang sudah ada per kelompok 200 nomor (batas panjang URL PostgREST),
      // bukan satu query per nomor.
      const phones = Array.from(new Set((parsedRows as ParentCsvRow[]).map((row) => normalizePhone(row.phone))));
      const existingRows: { id: string; login_identifier: string }[] = [];
      for (let i = 0; i < phones.length; i += 200) {
        const { data, error } = await adminClient
          .from('profiles')
          .select('id, login_identifier')
          .in('login_identifier', phones.slice(i, i + 200))
          .eq('role', 'wali_murid');
        if (error) throw new Error(`Gagal memeriksa akun wali: ${error.message}`);
        existingRows.push(...(data ?? []));
      }
      const existingByPhone = new Map<string, string>();
      for (const p of existingRows) {
        // Sama seperti .maybeSingle() sebelumnya: nomor ganda di data lama adalah kesalahan.
        if (existingByPhone.has(p.login_identifier)) {
          throw new Error(`Gagal memeriksa akun wali ${p.login_identifier}: lebih dari satu akun wali memakai nomor ini.`);
        }
        existingByPhone.set(p.login_identifier, p.id);
      }

      for (const row of parsedRows as ParentCsvRow[]) {
        const phone = normalizePhone(row.phone);
        let entry = profileByPhone.get(phone);
        if (!entry) {
          const existingId = existingByPhone.get(phone);
          const existing = existingId ? { id: existingId } : null;
          if (existing) {
            entry = { id: existing.id, isNew: false };
          } else {
            const password = randomPassword('WaliFajar');
            const email = row.email ? row.email.toLowerCase() : `${phone}@wali.sdit-fajar.sch.id`;
            const id = await createAuthUser(email, password, { name: row.parent_name, role: 'wali_murid', login_identifier: phone });
            entry = { id, isNew: true };
            credentials.push({ name: row.parent_name, login: phone, initialPassword: password });
          }
          profileByPhone.set(phone, entry);
        }
        rpcRows.push({
          ...row,
          phone,
          email: row.email ? row.email.toLowerCase() : `${phone}@wali.sdit-fajar.sch.id`,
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
