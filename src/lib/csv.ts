/**
 * Parser CSV kecil untuk berkas import: buang BOM, pemisah `,` atau `;` (Excel berlokal
 * Indonesia menyimpan CSV dengan `;`), kolom ber-kutip ("a, b", "" = kutip), baris kosong diabaikan.
 * Header dijadikan huruf kecil.
 */
export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const source = text.replace(/^﻿/, '');
  const firstLine = source.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = firstLine.includes(';') && !firstLine.includes(',') ? ';' : ',';

  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let quoted = false;

  const endField = () => {
    record.push(field.trim());
    field = '';
  };
  const endRecord = () => {
    endField();
    if (record.some((value) => value !== '')) records.push(record);
    record = [];
  };

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) endField();
    else if (ch === '\n') endRecord();
    else if (ch !== '\r') field += ch;
  }
  endRecord();

  if (records.length < 2) return { headers: [], rows: [] };
  const headers = records[0].map((h) => h.toLowerCase());
  const rows = records.slice(1).map((values) => {
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] ?? '';
    });
    return row;
  });
  return { headers, rows };
}
