import 'server-only';
import ExcelJS from 'exceljs';
import { unzipSync } from 'fflate';
import { detectFileKind } from '@/lib/supabase/storage';

const MAX_EXCEL_ROWS = 1005;
const MAX_EXCEL_COLS = 50;
const MAX_ZIP_ENTRIES = 100;
const MAX_ZIP_UNCOMPRESSED_BYTES = 25 * 1024 * 1024; // 25 MB batas anti ZIP-bomb

/** Validasi header ZIP sebelum diproses ExcelJS untuk mencegah ZIP bomb & path traversal. */
function assertSafeXlsxZip(bytes: Uint8Array): void {
  let entryCount = 0;
  let totalUncompressed = 0;
  let violation: string | null = null;

  try {
    unzipSync(bytes, {
      filter(file) {
        entryCount += 1;
        if (entryCount > MAX_ZIP_ENTRIES) {
          violation = 'Struktur berkas Excel terlalu kompleks atau mencurigakan.';
          throw new Error(violation);
        }
        if (
          file.name.includes('..') ||
          file.name.startsWith('/') ||
          file.name.startsWith('\\')
        ) {
          violation = 'Struktur berkas Excel tidak valid.';
          throw new Error(violation);
        }
        if (Number.isFinite(file.originalSize) && file.originalSize > 0) {
          totalUncompressed += file.originalSize;
          if (totalUncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) {
            violation = 'Ukuran isi berkas Excel melebihi batas keamanan server.';
            throw new Error(violation);
          }
        }
        return false; // hanya periksa header ZIP tanpa dekompresi isi
      },
    });
  } catch (err) {
    if (violation) throw new Error(violation);
    throw err instanceof Error
      ? new Error('Berkas Excel tidak dapat dibaca. Pastikan formatnya .xlsx yang valid.')
      : new Error('Berkas Excel tidak dapat dibaca.');
  }
}

/** Ubah nilai sel Excel menjadi teks: tanggal → YYYY-MM-DD, formula → hasilnya, rich text → teksnya. */
function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10); // exceljs memberi tanggal Excel sebagai UTC
  if (typeof value === 'object') {
    if ('result' in value) return cellText(value.result as ExcelJS.CellValue);
    if ('richText' in value) return value.richText.map((part) => part.text).join('').trim();
    if ('text' in value) return String(value.text).trim();
    return '';
  }
  return String(value).trim();
}

/**
 * Baca sheet pertama berkas .xlsx menjadi baris berkunci header huruf kecil. Baris kosong dilewati.
 * Melempar Error berpesan bahasa Indonesia bila berkas rusak, kosong, atau header tidak lengkap.
 */
export async function parseExcelRows(
  buffer: ArrayBuffer,
  requiredHeaders: string[]
): Promise<Record<string, string>[]> {
  const bytes = new Uint8Array(buffer);
  if (detectFileKind(bytes.subarray(0, 16)) !== 'zip') {
    throw new Error('Berkas Excel tidak dapat dibaca. Pastikan formatnya .xlsx yang valid.');
  }
  assertSafeXlsxZip(bytes);
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new Error('Berkas Excel tidak dapat dibaca. Pastikan formatnya .xlsx yang valid.');
  }
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error('Berkas Excel tidak memiliki sheet.');
  if (sheet.rowCount > MAX_EXCEL_ROWS) {
    throw new Error(`Jumlah baris Excel melebihi batas (${MAX_EXCEL_ROWS} baris). Pecah berkas menjadi beberapa bagian.`);
  }
  if (sheet.columnCount > MAX_EXCEL_COLS) {
    throw new Error(`Jumlah kolom Excel melebihi batas (${MAX_EXCEL_COLS} kolom). Gunakan template terbaru.`);
  }

  const headers: string[] = [];
  sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, col) => {
    headers[col - 1] = cellText(cell.value).toLowerCase();
  });
  const missing = requiredHeaders.filter((h) => !headers.includes(h));
  if (missing.length) throw new Error(`Kolom wajib tidak ditemukan di baris pertama: ${missing.join(', ')}. Gunakan template terbaru.`);

  const rows: Record<string, string>[] = [];
  sheet.eachRow((excelRow, rowNumber) => {
    if (rowNumber === 1) return;
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      if (header) row[header] = cellText(excelRow.getCell(idx + 1).value);
    });
    if (Object.values(row).some((v) => v !== '')) rows.push(row);
  });
  return rows;
}
