import 'server-only';
import { randomUUID } from 'crypto';
import ExcelJS from 'exceljs';
import { parseExcelRows } from '@/lib/excel';
import {
  KAHOOT_TIME_LIMITS,
  kahootQuestionSchema,
  type KahootPointsMode,
  type KahootQuestion,
  type KahootTimeLimit,
} from '@/validations/kahoot.schema';

export const KAHOOT_EXCEL_REQUIRED_HEADERS = [
  'pertanyaan',
  'pilihan_a',
  'pilihan_b',
  'pilihan_c',
  'pilihan_d',
  'jawaban_benar',
] as const;

export const KAHOOT_EXCEL_ALL_HEADERS = [
  ...KAHOOT_EXCEL_REQUIRED_HEADERS,
  'durasi_detik',
  'poin_ganda',
] as const;

const SAMPLE_ROWS = [
  {
    pertanyaan: 'Berapakah jumlah Rukun Islam?',
    pilihan_a: '3 perkara',
    pilihan_b: '4 perkara',
    pilihan_c: '5 perkara',
    pilihan_d: '6 perkara',
    jawaban_benar: 'C',
    durasi_detik: 15,
    poin_ganda: 'Standar',
  },
  {
    pertanyaan: 'Hasil dari 7 × 8 adalah...',
    pilihan_a: '54',
    pilihan_b: '56',
    pilihan_c: '58',
    pilihan_d: '64',
    jawaban_benar: 'B',
    durasi_detik: 15,
    poin_ganda: 'Standar',
  },
  {
    pertanyaan: 'Proses tumbuhan membuat makanan dengan bantuan cahaya matahari disebut...',
    pilihan_a: 'Respirasi',
    pilihan_b: 'Fotosintesis',
    pilihan_c: 'Evaporasi',
    pilihan_d: 'Fermentasi',
    jawaban_benar: 'B',
    durasi_detik: 20,
    poin_ganda: 'Ganda',
  },
];

/** Bangun template Excel (.xlsx) resmi untuk impor soal Kahoot! lengkap dengan validasi dropdown & panduan. */
export async function buildKahootTemplateWorkbook(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SDIT Fajar';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Soal Kahoot', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet.columns = [
    { header: 'pertanyaan', key: 'pertanyaan', width: 48 },
    { header: 'pilihan_a', key: 'pilihan_a', width: 22 },
    { header: 'pilihan_b', key: 'pilihan_b', width: 22 },
    { header: 'pilihan_c', key: 'pilihan_c', width: 22 },
    { header: 'pilihan_d', key: 'pilihan_d', width: 22 },
    { header: 'jawaban_benar', key: 'jawaban_benar', width: 16 },
    { header: 'durasi_detik', key: 'durasi_detik', width: 15 },
    { header: 'poin_ganda', key: 'poin_ganda', width: 15 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF46178F' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
    };
  });

  for (const sample of SAMPLE_ROWS) {
    const row = sheet.addRow(sample);
    row.eachCell((cell, colNumber) => {
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber >= 6 ? 'center' : 'left',
        wrapText: true,
      };
    });
  }

  // Tambahkan data validation dropdown untuk baris 2–51 (maks 50 soal).
  for (let rowNum = 2; rowNum <= 51; rowNum += 1) {
    sheet.getCell(`F${rowNum}`).dataValidation = {
      type: 'list',
      allowBlank: false,
      formulae: ['"A,B,C,D"'],
      showErrorMessage: true,
      errorTitle: 'Jawaban Tidak Valid',
      error: 'Pilih huruf A, B, C, atau D.',
    };
    sheet.getCell(`G${rowNum}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"10,15,20,30,45,60"'],
      showErrorMessage: true,
      errorTitle: 'Durasi Tidak Valid',
      error: 'Pilih durasi: 10, 15, 20, 30, 45, atau 60 detik.',
    };
    sheet.getCell(`H${rowNum}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"Standar,Ganda"'],
      showErrorMessage: true,
      errorTitle: 'Mode Poin Tidak Valid',
      error: 'Pilih Standar atau Ganda.',
    };
  }

  const guide = workbook.addWorksheet('Petunjuk');
  guide.columns = [
    { header: 'Kolom', key: 'col', width: 22 },
    { header: 'Wajib', key: 'req', width: 12 },
    { header: 'Keterangan & Format', key: 'desc', width: 64 },
  ];
  const guideHeader = guide.getRow(1);
  guideHeader.height = 24;
  guideHeader.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF46178F' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });

  const guideRows = [
    { col: 'pertanyaan', req: 'Wajib', desc: 'Teks soal (3–240 karakter).' },
    { col: 'pilihan_a', req: 'Wajib', desc: 'Jawaban pilihan A / Merah ▲ (1–120 karakter).' },
    { col: 'pilihan_b', req: 'Wajib', desc: 'Jawaban pilihan B / Biru ◆ (1–120 karakter).' },
    { col: 'pilihan_c', req: 'Wajib', desc: 'Jawaban pilihan C / Kuning ● (1–120 karakter).' },
    { col: 'pilihan_d', req: 'Wajib', desc: 'Jawaban pilihan D / Hijau ■ (1–120 karakter).' },
    { col: 'jawaban_benar', req: 'Wajib', desc: 'Isi A, B, C, atau D (juga menerima angka 1, 2, 3, atau 4).' },
    { col: 'durasi_detik', req: 'Opsional', desc: 'Salah satu dari 10, 15, 20, 30, 45, atau 60. Kosong = 15 detik.' },
    { col: 'poin_ganda', req: 'Opsional', desc: 'Isi "Standar" atau "Ganda" (2× poin). Kosong = Standar.' },
    { col: 'Batas Soal', req: 'Info', desc: 'Maksimal 50 soal per kuis. Jangan ubah nama header pada baris 1 sheet Soal Kahoot.' },
  ];
  for (const r of guideRows) {
    guide.addRow(r);
  }

  const raw = await workbook.xlsx.writeBuffer();
  return Buffer.from(raw);
}

function parseAnswerIndex(raw: string): number | null {
  const cleaned = raw.trim().toUpperCase();
  if (cleaned === 'A' || cleaned === '1') return 0;
  if (cleaned === 'B' || cleaned === '2') return 1;
  if (cleaned === 'C' || cleaned === '3') return 2;
  if (cleaned === 'D' || cleaned === '4') return 3;
  return null;
}

function parsePointsMode(raw: string): KahootPointsMode | null {
  const cleaned = raw.trim().toLowerCase();
  if (
    cleaned === '' ||
    cleaned === 'standar' ||
    cleaned === 'standard' ||
    cleaned === 'tidak' ||
    cleaned === '1x' ||
    cleaned === 'no' ||
    cleaned === 'false' ||
    cleaned === '0'
  ) {
    return 'standard';
  }
  if (
    cleaned === 'ganda' ||
    cleaned === 'ya' ||
    cleaned === '2x' ||
    cleaned === 'double' ||
    cleaned === 'yes' ||
    cleaned === 'true' ||
    cleaned === '1'
  ) {
    return 'double';
  }
  return null;
}

/** Parse & validasi berkas Excel (.xlsx) soal Kahoot menjadi array KahootQuestion. */
export async function parseKahootExcelBuffer(
  buffer: ArrayBuffer
): Promise<{ questions: KahootQuestion[]; errors: string[] }> {
  const rows = await parseExcelRows(buffer, [...KAHOOT_EXCEL_REQUIRED_HEADERS]);
  if (rows.length === 0) {
    return { questions: [], errors: ['Berkas Excel tidak berisi baris soal.'] };
  }
  if (rows.length > 50) {
    return {
      questions: [],
      errors: [`Maksimal 50 soal per kuis (berkas berisi ${rows.length} baris).`],
    };
  }

  const questions: KahootQuestion[] = [];
  const errors: string[] = [];

  rows.forEach((row, idx) => {
    const lineNo = idx + 2;
    const correctIndex = parseAnswerIndex(row.jawaban_benar ?? '');
    if (correctIndex === null) {
      errors.push(`Baris ${lineNo}: kolom jawaban_benar harus A, B, C, atau D.`);
      return;
    }

    const rawDuration = (row.durasi_detik ?? '').trim();
    let timeLimit: KahootTimeLimit = 15;
    if (rawDuration !== '') {
      const parsedDuration = Number(rawDuration);
      if (
        !Number.isInteger(parsedDuration) ||
        !(KAHOOT_TIME_LIMITS as readonly number[]).includes(parsedDuration)
      ) {
        errors.push(
          `Baris ${lineNo}: durasi_detik harus salah satu dari 10, 15, 20, 30, 45, atau 60.`
        );
        return;
      }
      timeLimit = parsedDuration as KahootTimeLimit;
    }

    const pointsMode = parsePointsMode(row.poin_ganda ?? '');
    if (!pointsMode) {
      errors.push(`Baris ${lineNo}: poin_ganda isi "Standar" atau "Ganda".`);
      return;
    }

    const candidate = {
      id: `imp-${randomUUID().slice(0, 8)}-${idx + 1}`,
      prompt: (row.pertanyaan ?? '').trim(),
      options: [
        (row.pilihan_a ?? '').trim(),
        (row.pilihan_b ?? '').trim(),
        (row.pilihan_c ?? '').trim(),
        (row.pilihan_d ?? '').trim(),
      ],
      correct_index: correctIndex,
      time_limit_sec: timeLimit,
      points_mode: pointsMode,
    };

    const parsed = kahootQuestionSchema.safeParse(candidate);
    if (!parsed.success) {
      const firstMsg = parsed.error.issues[0]?.message ?? 'Format soal tidak valid.';
      errors.push(`Baris ${lineNo}: ${firstMsg}`);
      return;
    }

    questions.push(parsed.data);
  });

  return { questions, errors };
}
