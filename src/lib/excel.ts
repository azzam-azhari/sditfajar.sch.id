import 'server-only';
import ExcelJS from 'exceljs';
import { detectFileKind } from '@/lib/supabase/storage';

const MAX_EXCEL_ROWS = 1005;
const MAX_EXCEL_COLS = 50;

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
