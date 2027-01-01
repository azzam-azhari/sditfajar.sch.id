import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { zipSync } from 'fflate';
import { parseExcelRows } from './excel';

const HEADERS = ['nis', 'name', 'birth_date'];

async function workbookBuffer(build: (sheet: ExcelJS.Worksheet) => void): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  build(wb.addWorksheet('Data'));
  const buf = await wb.xlsx.writeBuffer();
  return buf as ArrayBuffer;
}

describe('parseExcelRows', () => {
  it('membaca teks, angka, tanggal, formula, dan melewati baris kosong', async () => {
    const buffer = await workbookBuffer((s) => {
      s.addRow(['NIS', 'Name', ' birth_date ']);
      s.addRow(['0012', 'Ahmad', new Date(Date.UTC(2019, 4, 12))]);
      s.addRow([20260101, { richText: [{ text: 'Fati' }, { text: 'mah' }] }, '2019-08-20']);
      s.addRow([]);
      s.addRow(['20260103', { formula: '"Ray"&"yan"', result: 'Rayyan' }, '']);
    });
    expect(await parseExcelRows(buffer, HEADERS)).toEqual([
      { nis: '0012', name: 'Ahmad', birth_date: '2019-05-12' },
      { nis: '20260101', name: 'Fatimah', birth_date: '2019-08-20' },
      { nis: '20260103', name: 'Rayyan', birth_date: '' },
    ]);
  });

  it('menolak header yang tidak lengkap', async () => {
    const buffer = await workbookBuffer((s) => s.addRow(['nis', 'name']));
    await expect(parseExcelRows(buffer, HEADERS)).rejects.toThrow('birth_date');
  });

  it('menolak berkas yang bukan xlsx', async () => {
    await expect(parseExcelRows(new TextEncoder().encode('bukan zip').buffer, HEADERS)).rejects.toThrow('tidak dapat dibaca');
  });

  it('menolak sheet dengan jumlah kolom melebihi batas', async () => {
    const buffer = await workbookBuffer((s) => {
      const row = [...HEADERS, ...Array.from({ length: 50 }, (_, i) => `col_${i}`)];
      s.addRow(row);
    });
    await expect(parseExcelRows(buffer, HEADERS)).rejects.toThrow('Jumlah kolom Excel melebihi batas');
  });

  it('menolak arsip ZIP dengan path traversal (..)', async () => {
    const malicious = zipSync({ '../evil.xml': new TextEncoder().encode('<x/>') });
    await expect(
      parseExcelRows(malicious.buffer.slice(malicious.byteOffset, malicious.byteOffset + malicious.byteLength) as ArrayBuffer, HEADERS)
    ).rejects.toThrow('Struktur berkas Excel tidak valid');
  });

  it('menolak arsip ZIP dengan jumlah entri melebihi batas', async () => {
    const entries: Record<string, Uint8Array> = {};
    for (let i = 0; i <= 105; i++) {
      entries[`xl/worksheets/sheet${i}.xml`] = new TextEncoder().encode('<x/>');
    }
    const bloated = zipSync(entries);
    await expect(
      parseExcelRows(bloated.buffer.slice(bloated.byteOffset, bloated.byteOffset + bloated.byteLength) as ArrayBuffer, HEADERS)
    ).rejects.toThrow('Struktur berkas Excel terlalu kompleks');
  });
});
