import { z } from 'zod';

export const ID_CARD_TEMPLATES = [
  {
    id: 'islamic_geometric',
    label: 'Islami Geometris',
    description: 'Pola bintang geometris halus dengan sentuhan zamrud dan emas',
    defaultPrimary: '#065f46',
    defaultAccent: '#d97706',
    defaultCard: '#f8faf8',
    defaultText: '#064e3b',
    defaultStrap: '#065f46',
  },
  {
    id: 'modern_wave',
    label: 'Modern Wave',
    description: 'Gelombang modern tegas dengan nuansa akademik bersih',
    defaultPrimary: '#0f4c81',
    defaultAccent: '#10b981',
    defaultCard: '#ffffff',
    defaultText: '#0f172a',
    defaultStrap: '#0f4c81',
  },
  {
    id: 'classic_formal',
    label: 'Klasik Akademik',
    description: 'Bingkai ganda resmi dengan kepala kartu elegan',
    defaultPrimary: '#1e3a8a',
    defaultAccent: '#eab308',
    defaultCard: '#ffffff',
    defaultText: '#111827',
    defaultStrap: '#1e3a8a',
  },
  {
    id: 'minimal_clean',
    label: 'Minimalis Bersih',
    description: 'Tata letak lapang minimalis dengan aksen garis vertikal',
    defaultPrimary: '#18181b',
    defaultAccent: '#2563eb',
    defaultCard: '#ffffff',
    defaultText: '#09090b',
    defaultStrap: '#18181b',
  },
  {
    id: 'vibrant_badge',
    label: 'Vibrant Badge',
    description: 'Komposisi diagonal cerah ramah siswa sekolah dasar',
    defaultPrimary: '#0284c7',
    defaultAccent: '#f97316',
    defaultCard: '#ffffff',
    defaultText: '#0f172a',
    defaultStrap: '#0284c7',
  },
] as const;

export type IdCardTemplateId = (typeof ID_CARD_TEMPLATES)[number]['id'];
export type IdCardOrientation = 'portrait' | 'landscape';
export type IdCardFinish = 'glossy' | 'matte' | 'holographic' | 'metallic';
export type IdCardMetal = 'silver' | 'gold' | 'graphite';

export const LANYARD_SIZE_OPTIONS = [
  {
    id: '10mm',
    label: '1 cm (10 mm)',
    shortLabel: '1 cm',
    widthCm: 1,
    widthMm: 10,
    lengthRange: '85 – 90 cm',
    foldedHeight: '± 42 – 45 cm',
    description:
      'Sangat ramping dan ringan, umumnya untuk tali polos atau sablon 1 warna tanpa stopper. Cocok untuk gantungan kunci atau kartu akses minimalis.',
    strapWidth3D: 0.42,
    strapLength3D: 0.38,
    exportLengthCm: 90,
    exportWidthPx: 7087,
    exportHeightPx: 79,
  },
  {
    id: '15mm',
    label: '1,5 cm (15 mm)',
    shortLabel: '1,5 cm',
    widthCm: 1.5,
    widthMm: 15,
    lengthRange: '85 – 90 cm',
    foldedHeight: '± 42 – 45 cm',
    description:
      'Ringkas dan ekonomis. Mendukung cetak full color untuk teks satu baris atau logo sederhana, sering dipakai untuk sekolah, kampus, atau gantungan HP.',
    strapWidth3D: 0.62,
    strapLength3D: 0.42,
    exportLengthCm: 90,
    exportWidthPx: 7087,
    exportHeightPx: 118,
  },
  {
    id: '20mm',
    label: '2 cm (20 mm)',
    shortLabel: '2 cm',
    widthCm: 2,
    widthMm: 20,
    lengthRange: '85 – 90 cm',
    foldedHeight: '± 45 cm',
    description:
      'Ukuran paling populer untuk ID card kantor, seminar, dan kepanitiaan karena proporsinya seimbang serta ruang desainnya cukup lega.',
    strapWidth3D: 0.85,
    strapLength3D: 0.48,
    exportLengthCm: 90,
    exportWidthPx: 7087,
    exportHeightPx: 157,
  },
  {
    id: '25mm',
    label: '2,5 cm (25 mm)',
    shortLabel: '2,5 cm',
    widthCm: 2.5,
    widthMm: 25,
    lengthRange: '90 cm',
    foldedHeight: '± 45 cm',
    description:
      'Lebih lebar dan mencolok. Ideal jika desain memuat banyak logo sponsor, teks berukuran besar, atau motif detail untuk event besar.',
    strapWidth3D: 1.08,
    strapLength3D: 0.52,
    exportLengthCm: 90,
    exportWidthPx: 7087,
    exportHeightPx: 197,
  },
  {
    id: '30mm',
    label: '3 cm (30 mm)',
    shortLabel: '3 cm',
    widthCm: 3,
    widthMm: 30,
    lengthRange: '90 – 100 cm',
    foldedHeight: '± 45 – 50 cm',
    description:
      'Ukuran ekstra besar yang jarang dipakai untuk ID card harian, melainkan lebih umum untuk tali medali penghargaan atau kebutuhan merchandise khusus.',
    strapWidth3D: 1.35,
    strapLength3D: 0.6,
    exportLengthCm: 100,
    exportWidthPx: 7874,
    exportHeightPx: 236,
  },
] as const;

export type LanyardSizeOption = (typeof LANYARD_SIZE_OPTIONS)[number];
export type LanyardSizeId = LanyardSizeOption['id'];

export function getLanyardSizeOption(size?: string | null): LanyardSizeOption {
  return LANYARD_SIZE_OPTIONS.find((opt) => opt.id === size) ?? LANYARD_SIZE_OPTIONS[1];
}

export const ID_CARD_SIZE_OPTIONS = [
  {
    id: 'B1',
    label: 'B1',
    widthCm: 5.5,
    heightCm: 8.5,
    paperLabel: '5,5 × 8,5 cm',
    outerPlasticLabel: '6,5 × 10,2 cm',
    orientation: 'portrait',
    description:
      'Portrait — Seukuran kartu ATM, cocok untuk peserta seminar atau tamu (visitor).',
    exportWidthPx: 650,
    exportHeightPx: 1004,
    dimensions3D: [1.43, 2.21] as const,
    stageSize3D: 0.54,
  },
  {
    id: 'B2',
    label: 'B2',
    widthCm: 7.0,
    heightCm: 10.5,
    paperLabel: '7,0 × 10,5 cm',
    outerPlasticLabel: '7,9 × 12,6 cm',
    orientation: 'portrait',
    description:
      'Portrait — Paling populer untuk panitia, muat nama, divisi, foto, dan QR code.',
    exportWidthPx: 827,
    exportHeightPx: 1240,
    dimensions3D: [1.82, 2.73] as const,
    stageSize3D: 0.6,
  },
  {
    id: 'B3',
    label: 'B3',
    widthCm: 8.5,
    heightCm: 10.5,
    paperLabel: '8,5 × 10,5 cm',
    outerPlasticLabel: '9,5 × 12,6 cm',
    orientation: 'portrait',
    description:
      'Portrait — Lebih lebar untuk acara besar yang mencantumkan banyak logo sponsor.',
    exportWidthPx: 1004,
    exportHeightPx: 1240,
    dimensions3D: [2.21, 2.73] as const,
    stageSize3D: 0.64,
  },
  {
    id: 'B4',
    label: 'B4',
    widthCm: 9.5,
    heightCm: 13.5,
    paperLabel: '9,5 × 13,5 cm',
    outerPlasticLabel: '10,6 × 15,5 cm',
    orientation: 'portrait',
    description:
      'Portrait — Ukuran besar untuk kru konser, festival, atau pameran.',
    exportWidthPx: 1122,
    exportHeightPx: 1594,
    dimensions3D: [2.47, 3.51] as const,
    stageSize3D: 0.72,
  },
  {
    id: 'A1',
    label: 'A1',
    widthCm: 8.5,
    heightCm: 5.3,
    paperLabel: '8,5 × 5,3 cm',
    outerPlasticLabel: '9,9 × 6,8 cm',
    orientation: 'landscape',
    description: 'Landscape (mendatar) — Seukuran kartu ATM posisi tidur.',
    exportWidthPx: 1004,
    exportHeightPx: 626,
    dimensions3D: [2.21, 1.38] as const,
    stageSize3D: 0.48,
  },
  {
    id: 'A2',
    label: 'A2',
    widthCm: 9.1,
    heightCm: 6.7,
    paperLabel: '9,1 × 6,7 cm',
    outerPlasticLabel: '10,6 × 8,2 cm',
    orientation: 'landscape',
    description:
      'Landscape (mendatar) — Cocok untuk tanda pengenal peserta posisi horizontal.',
    exportWidthPx: 1075,
    exportHeightPx: 791,
    dimensions3D: [2.37, 1.74] as const,
    stageSize3D: 0.56,
  },
  {
    id: 'A3',
    label: 'A3',
    widthCm: 10.0,
    heightCm: 8.0,
    paperLabel: '10,0 × 8,0 cm',
    outerPlasticLabel: '11,5 × 9,2 cm',
    orientation: 'landscape',
    description:
      'Landscape (mendatar) — Ukuran ekstra lebar untuk event atau pameran.',
    exportWidthPx: 1181,
    exportHeightPx: 945,
    dimensions3D: [2.6, 2.08] as const,
    stageSize3D: 0.64,
  },
] as const;

export type IdCardSizeOption = (typeof ID_CARD_SIZE_OPTIONS)[number];
export type IdCardSizeId = IdCardSizeOption['id'];

export function getIdCardSizeOption(
  size?: string | null,
  orientationFallback?: IdCardOrientation
): IdCardSizeOption {
  const matched = ID_CARD_SIZE_OPTIONS.find((opt) => opt.id === size);
  if (matched) return matched;
  return orientationFallback === 'landscape' ? ID_CARD_SIZE_OPTIONS[4] : ID_CARD_SIZE_OPTIONS[0];
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export const DEFAULT_BACK_RULES = [
  'Kartu ini merupakan identitas resmi siswa dan wajib dibawa selama berada di lingkungan sekolah.',
  'Kartu hanya boleh digunakan oleh pemilik yang tertera dan tidak dapat dipindahtangankan.',
  'Jika menggunakan fitur QR Absensi, pindai kartu saat kedatangan sebelum batas waktu masuk dan saat pulang.',
  'Apabila kartu hilang atau rusak, segera lapor kepada wali kelas atau staf tata usaha sekolah.',
];

export const idCardConfigSchema = z.object({
  template: z.enum([
    'modern_wave',
    'islamic_geometric',
    'classic_formal',
    'minimal_clean',
    'vibrant_badge',
  ]),
  orientation: z.enum(['portrait', 'landscape']),
  cardSize: z.enum(['B1', 'B2', 'B3', 'B4', 'A1', 'A2', 'A3']),
  showQrCode: z.boolean(),
  primaryColor: z.string().regex(HEX_COLOR_RE, 'Warna utama harus format hex #RRGGBB'),
  accentColor: z.string().regex(HEX_COLOR_RE, 'Warna aksen harus format hex #RRGGBB'),
  cardColor: z.string().regex(HEX_COLOR_RE, 'Warna kartu harus format hex #RRGGBB'),
  textColor: z.string().regex(HEX_COLOR_RE, 'Warna teks harus format hex #RRGGBB'),
  strapColor: z.string().regex(HEX_COLOR_RE, 'Warna tali lanyard harus format hex #RRGGBB'),
  finish: z.enum(['glossy', 'matte', 'holographic', 'metallic']),
  metal: z.enum(['silver', 'gold', 'graphite']),
  cornerRadius: z.number().min(0).max(1),
  lanyardSize: z.enum(['10mm', '15mm', '20mm', '25mm', '30mm']),
  lanyardText: z.string().trim().max(60, 'Teks tali depan maksimal 60 karakter'),
  lanyardBackText: z.string().trim().max(80, 'Teks tali belakang maksimal 80 karakter'),
  cardTitle: z.string().trim().min(2, 'Judul kartu minimal 2 karakter').max(40, 'Judul kartu maksimal 40 karakter'),
  academicYearLabel: z.string().trim().max(30, 'Label tahun ajaran maksimal 30 karakter'),
  backTitle: z.string().trim().min(2, 'Judul sisi belakang minimal 2 karakter').max(60, 'Judul belakang maksimal 60 karakter'),
  backRules: z.array(z.string().trim().min(1).max(220)).max(8, 'Maksimal 8 poin tata tertib'),
  backFooterNote: z.string().trim().max(220, 'Catatan kaki maksimal 220 karakter'),
});

export type IdCardConfig = z.infer<typeof idCardConfigSchema>;

export const DEFAULT_ID_CARD_CONFIG: IdCardConfig = {
  template: 'islamic_geometric',
  orientation: 'portrait',
  cardSize: 'B1',
  showQrCode: true,
  primaryColor: '#065f46',
  accentColor: '#d97706',
  cardColor: '#f8faf8',
  textColor: '#064e3b',
  strapColor: '#065f46',
  finish: 'glossy',
  metal: 'silver',
  cornerRadius: 0.3,
  lanyardSize: '15mm',
  lanyardText: '',
  lanyardBackText: '',
  cardTitle: 'KARTU PELAJAR',
  academicYearLabel: '',
  backTitle: 'TATA TERTIB & KETERANGAN KARTU',
  backRules: DEFAULT_BACK_RULES,
  backFooterNote: 'Apabila menemukan kartu ini, mohon mengembalikannya ke alamat sekolah di atas.',
};

const VALID_TEMPLATES = new Set<string>(ID_CARD_TEMPLATES.map((t) => t.id));
const VALID_FINISHES = new Set<string>(['glossy', 'matte', 'holographic', 'metallic']);
const VALID_METALS = new Set<string>(['silver', 'gold', 'graphite']);
const VALID_LANYARD_SIZES = new Set<string>(LANYARD_SIZE_OPTIONS.map((o) => o.id));
const VALID_CARD_SIZES = new Set<string>(ID_CARD_SIZE_OPTIONS.map((o) => o.id));

function safeHex(val: unknown, fallback: string): string {
  return typeof val === 'string' && HEX_COLOR_RE.test(val.trim()) ? val.trim().toLowerCase() : fallback;
}

function safeString(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return trimmed.slice(0, maxLen);
}

/**
 * Menggabungkan konfigurasi JSON dari database dengan nilai default secara aman.
 */
export function normalizeIdCardConfig(raw: unknown): IdCardConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_ID_CARD_CONFIG, backRules: [...DEFAULT_BACK_RULES] };
  }
  const obj = raw as Record<string, unknown>;

  const template =
    typeof obj.template === 'string' && VALID_TEMPLATES.has(obj.template)
      ? (obj.template as IdCardTemplateId)
      : DEFAULT_ID_CARD_CONFIG.template;

  const rawOrientation: IdCardOrientation =
    obj.orientation === 'landscape' ? 'landscape' : 'portrait';

  const cardSize: IdCardSizeId =
    typeof obj.cardSize === 'string' && VALID_CARD_SIZES.has(obj.cardSize)
      ? (obj.cardSize as IdCardSizeId)
      : rawOrientation === 'landscape'
        ? 'A1'
        : 'B1';

  const orientation: IdCardOrientation = getIdCardSizeOption(cardSize, rawOrientation).orientation;

  const finish =
    typeof obj.finish === 'string' && VALID_FINISHES.has(obj.finish)
      ? (obj.finish as IdCardFinish)
      : DEFAULT_ID_CARD_CONFIG.finish;

  const metal =
    typeof obj.metal === 'string' && VALID_METALS.has(obj.metal)
      ? (obj.metal as IdCardMetal)
      : DEFAULT_ID_CARD_CONFIG.metal;

  const cornerRadiusRaw = typeof obj.cornerRadius === 'number' && Number.isFinite(obj.cornerRadius)
    ? obj.cornerRadius
    : DEFAULT_ID_CARD_CONFIG.cornerRadius;
  const cornerRadius = Math.min(1, Math.max(0, cornerRadiusRaw));

  const lanyardSize: LanyardSizeId =
    typeof obj.lanyardSize === 'string' && VALID_LANYARD_SIZES.has(obj.lanyardSize)
      ? (obj.lanyardSize as LanyardSizeId)
      : DEFAULT_ID_CARD_CONFIG.lanyardSize;

  const rulesRaw = Array.isArray(obj.backRules)
    ? obj.backRules
        .filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
        .map((r) => r.trim().slice(0, 220))
        .slice(0, 8)
    : DEFAULT_BACK_RULES;

  const cardTitle = safeString(obj.cardTitle, DEFAULT_ID_CARD_CONFIG.cardTitle, 40) || DEFAULT_ID_CARD_CONFIG.cardTitle;
  const backTitle = safeString(obj.backTitle, DEFAULT_ID_CARD_CONFIG.backTitle, 60) || DEFAULT_ID_CARD_CONFIG.backTitle;

  return {
    template,
    orientation,
    cardSize,
    showQrCode: typeof obj.showQrCode === 'boolean' ? obj.showQrCode : DEFAULT_ID_CARD_CONFIG.showQrCode,
    primaryColor: safeHex(obj.primaryColor, DEFAULT_ID_CARD_CONFIG.primaryColor),
    accentColor: safeHex(obj.accentColor, DEFAULT_ID_CARD_CONFIG.accentColor),
    cardColor: safeHex(obj.cardColor, DEFAULT_ID_CARD_CONFIG.cardColor),
    textColor: safeHex(obj.textColor, DEFAULT_ID_CARD_CONFIG.textColor),
    strapColor: safeHex(obj.strapColor, DEFAULT_ID_CARD_CONFIG.strapColor),
    finish,
    metal,
    cornerRadius,
    lanyardSize,
    lanyardText: safeString(obj.lanyardText, '', 60),
    lanyardBackText: safeString(obj.lanyardBackText, '', 80),
    cardTitle,
    academicYearLabel: safeString(obj.academicYearLabel, '', 30),
    backTitle,
    backRules: rulesRaw.length > 0 ? rulesRaw : [...DEFAULT_BACK_RULES],
    backFooterNote: safeString(obj.backFooterNote, DEFAULT_ID_CARD_CONFIG.backFooterNote, 220),
  };
}

export const ID_CARD_COLOR_PRESETS = [
  { name: 'Hijau Zamrud', primary: '#065f46', accent: '#d97706', strap: '#065f46', card: '#f8faf8', text: '#064e3b' },
  { name: 'Biru Samudra', primary: '#0f4c81', accent: '#10b981', strap: '#0f4c81', card: '#ffffff', text: '#0f172a' },
  { name: 'Royal Navy', primary: '#1e3a8a', accent: '#eab308', strap: '#1e3a8a', card: '#ffffff', text: '#111827' },
  { name: 'Teal Modern', primary: '#0f766e', accent: '#38bdf8', strap: '#0f766e', card: '#f8fafc', text: '#0f172a' },
  { name: 'Merah Marun', primary: '#881337', accent: '#f59e0b', strap: '#881337', card: '#fffafa', text: '#1f2937' },
  { name: 'Dark Elegan', primary: '#18181b', accent: '#3b82f6', strap: '#18181b', card: '#0f172a', text: '#f8fafc' },
] as const;
