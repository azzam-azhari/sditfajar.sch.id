import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import {
  buildKahootTemplateWorkbook,
  KAHOOT_EXCEL_ALL_HEADERS,
  parseKahootExcelBuffer,
} from './kahoot-import';

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

describe('kahoot Excel template & import parser', () => {
  it('round-trips the generated template workbook cleanly with 3 valid questions', async () => {
    const buffer = await buildKahootTemplateWorkbook();
    const result = await parseKahootExcelBuffer(toArrayBuffer(buffer));
    expect(result.errors).toEqual([]);
    expect(result.questions).toHaveLength(3);
    expect(result.questions[0].correct_index).toBe(2);
    expect(result.questions[0].points_mode).toBe('standard');
    expect(result.questions[2].points_mode).toBe('double');
    expect(result.questions[2].time_limit_sec).toBe(20);
  });

  it('accepts lowercase/numeric answers and various double-point labels', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Soal Kahoot');
    ws.addRow([...KAHOOT_EXCEL_ALL_HEADERS]);
    ws.addRow(['Soal satu', 'A1', 'B1', 'C1', 'D1', 'a', '', '']);
    ws.addRow(['Soal dua', 'A2', 'B2', 'C2', 'D2', '4', '30', 'Ya']);
    const buf = Buffer.from(await wb.xlsx.writeBuffer());

    const result = await parseKahootExcelBuffer(toArrayBuffer(buf));
    expect(result.errors).toEqual([]);
    expect(result.questions).toHaveLength(2);
    expect(result.questions[0].correct_index).toBe(0);
    expect(result.questions[0].time_limit_sec).toBe(15);
    expect(result.questions[0].points_mode).toBe('standard');
    expect(result.questions[1].correct_index).toBe(3);
    expect(result.questions[1].time_limit_sec).toBe(30);
    expect(result.questions[1].points_mode).toBe('double');
  });

  it('reports line-numbered validation errors for invalid rows', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Soal Kahoot');
    ws.addRow([...KAHOOT_EXCEL_ALL_HEADERS]);
    ws.addRow(['Soal invalid jawaban', 'A', 'B', 'C', 'D', 'E', '15', 'Standar']);
    ws.addRow(['Soal invalid durasi', 'A', 'B', 'C', 'D', 'B', '99', 'Standar']);
    const buf = Buffer.from(await wb.xlsx.writeBuffer());

    const result = await parseKahootExcelBuffer(toArrayBuffer(buf));
    expect(result.questions).toHaveLength(0);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]).toContain('Baris 2');
    expect(result.errors[1]).toContain('Baris 3');
  });
});
