import ExcelJS from 'exceljs';
import {
  BLOOD_TYPE_VALUES,
  GENDER_VALUES,
  MARITAL_STATUS_VALUES,
  RELIGION_VALUES,
  TEACHER_EDUCATION_VALUES,
  TEACHER_EMPLOYMENT_VALUES,
  TEACHER_STATUS_VALUES,
} from '@/constants/teacher';
import {
  CITIZENSHIP_VALUES,
  LIVING_WITH_VALUES,
  STUDENT_STATUS_VALUES,
  TRANSPORTATION_VALUES,
} from '@/constants/student';
import {
  MONTHLY_INCOME_VALUES,
  PARENT_EDUCATION_VALUES,
  PARENT_RELATIONSHIPS,
} from '@/constants/parent';

export interface TemplateColumnDef {
  key: string;
  width: number;
  required: boolean;
  description: string;
  options?: readonly string[];
}

const YES_NO_OPTIONS = ['ya', 'tidak'] as const;

export const TEACHER_TEMPLATE_COLUMNS: TemplateColumnDef[] = [
  // Wajib (4)
  {
    key: 'nuptk',
    width: 22,
    required: true,
    description: '16 digit angka, unik. Format teks agar tidak berubah menjadi notasi ilmiah.',
  },
  {
    key: 'first_name',
    width: 20,
    required: true,
    description: 'Nama depan resmi guru (minimal 2 karakter).',
  },
  {
    key: 'email',
    width: 30,
    required: true,
    description: 'Email aktif dan unik (digunakan untuk akun & login bawaan).',
  },
  {
    key: 'phone',
    width: 18,
    required: true,
    description: 'Nomor WhatsApp/HP aktif (minimal 9 karakter). Format teks agar angka 0 tetap utuh.',
  },

  // Opsional - Nama, Gelar & Akun
  {
    key: 'last_name',
    width: 20,
    required: false,
    description: 'Nama belakang resmi guru (kosongkan jika 1 kata).',
  },
  {
    key: 'title_prefix',
    width: 16,
    required: false,
    description: 'Gelar / sapaan depan, mis. Ustadz, Ustadzah, Drs., H.',
  },
  {
    key: 'title_suffix',
    width: 16,
    required: false,
    description: 'Gelar belakang, mis. S.Pd., S.Pd.I., M.Pd.',
  },
  {
    key: 'username',
    width: 20,
    required: false,
    description: 'Username login kustom (3–30 karakter huruf kecil, angka, ., _, -). Kosong = pakai email.',
  },

  // Opsional - Data Pribadi
  {
    key: 'gender',
    width: 10,
    required: false,
    description: 'L (laki-laki) atau P (perempuan).',
    options: GENDER_VALUES,
  },
  {
    key: 'nik',
    width: 22,
    required: false,
    description: 'NIK / No. KTP (16 digit angka, unik).',
  },
  {
    key: 'birth_place',
    width: 18,
    required: false,
    description: 'Tempat lahir.',
  },
  {
    key: 'birth_date',
    width: 14,
    required: false,
    description: 'Tanggal lahir format YYYY-MM-DD (contoh: 1990-05-12).',
  },
  {
    key: 'religion',
    width: 14,
    required: false,
    description: 'Agama.',
    options: RELIGION_VALUES,
  },
  {
    key: 'marital_status',
    width: 18,
    required: false,
    description: 'Status pernikahan.',
    options: MARITAL_STATUS_VALUES,
  },
  {
    key: 'blood_type',
    width: 14,
    required: false,
    description: 'Golongan darah.',
    options: BLOOD_TYPE_VALUES,
  },
  {
    key: 'ktp_address',
    width: 34,
    required: false,
    description: 'Alamat sesuai KTP.',
  },
  {
    key: 'domicile_address',
    width: 34,
    required: false,
    description: 'Alamat domisili saat ini.',
  },
  {
    key: 'emergency_contact_name',
    width: 24,
    required: false,
    description: 'Nama kontak darurat.',
  },
  {
    key: 'emergency_contact_relation',
    width: 18,
    required: false,
    description: 'Hubungan kontak darurat (mis. Istri, Suami, Orang Tua).',
  },
  {
    key: 'emergency_contact_phone',
    width: 18,
    required: false,
    description: 'Nomor HP kontak darurat (minimal 9 karakter).',
  },

  // Opsional - Kepegawaian & Pendidikan
  {
    key: 'status',
    width: 18,
    required: false,
    description: 'Status keaktifan guru. Kosong = aktif.',
    options: TEACHER_STATUS_VALUES,
  },
  {
    key: 'employment_type',
    width: 18,
    required: false,
    description: 'Jenis kepegawaian.',
    options: TEACHER_EMPLOYMENT_VALUES,
  },
  {
    key: 'niy',
    width: 18,
    required: false,
    description: 'Nomor Induk Yayasan (NIY / NIGY), unik.',
  },
  {
    key: 'join_date',
    width: 14,
    required: false,
    description: 'Tanggal mulai tugas (TMT) format YYYY-MM-DD.',
  },
  {
    key: 'last_education',
    width: 16,
    required: false,
    description: 'Jenjang pendidikan terakhir.',
    options: TEACHER_EDUCATION_VALUES,
  },
  {
    key: 'education_major',
    width: 24,
    required: false,
    description: 'Jurusan / program studi.',
  },
  {
    key: 'university',
    width: 28,
    required: false,
    description: 'Nama perguruan tinggi asal.',
  },
  {
    key: 'specialization',
    width: 24,
    required: false,
    description: 'Bidang keahlian / spesialisasi mengajar.',
  },
  {
    key: 'is_certified',
    width: 14,
    required: false,
    description: 'Status sertifikasi pendidik (ya / tidak). Kosong = tidak.',
    options: YES_NO_OPTIONS,
  },
  {
    key: 'nrg',
    width: 20,
    required: false,
    description: 'Nomor Registrasi Guru (diisi bila is_certified = ya).',
  },
  {
    key: 'bio',
    width: 34,
    required: false,
    description: 'Bio / keterangan singkat guru.',
  },
];

export const STUDENT_TEMPLATE_COLUMNS: TemplateColumnDef[] = [
  // Wajib (5)
  {
    key: 'nis',
    width: 16,
    required: true,
    description: 'Angka minimal 4 digit, unik. Format teks agar angka 0 di depan tidak hilang.',
  },
  {
    key: 'name',
    width: 28,
    required: true,
    description: 'Nama lengkap murid (minimal 3 karakter).',
  },
  {
    key: 'gender',
    width: 10,
    required: true,
    description: 'L (laki-laki) atau P (perempuan).',
    options: GENDER_VALUES,
  },
  {
    key: 'birth_place',
    width: 18,
    required: true,
    description: 'Tempat lahir.',
  },
  {
    key: 'birth_date',
    width: 14,
    required: true,
    description: 'Tanggal lahir format YYYY-MM-DD (contoh: 2019-05-12).',
  },

  // Opsional - Akun & Identitas
  {
    key: 'nisn',
    width: 16,
    required: false,
    description: 'NISN 10 digit angka, unik.',
  },
  {
    key: 'nickname',
    width: 16,
    required: false,
    description: 'Nama panggilan murid.',
  },
  {
    key: 'username',
    width: 20,
    required: false,
    description: 'Username login kustom (3–30 karakter). Kosong = pakai NIS.',
  },
  {
    key: 'nik',
    width: 22,
    required: false,
    description: 'NIK anak (16 digit angka, unik).',
  },
  {
    key: 'kk_number',
    width: 22,
    required: false,
    description: 'Nomor Kartu Keluarga (16 digit angka).',
  },
  {
    key: 'birth_certificate_number',
    width: 24,
    required: false,
    description: 'Nomor registrasi akta lahir.',
  },
  {
    key: 'religion',
    width: 14,
    required: false,
    description: 'Agama.',
    options: RELIGION_VALUES,
  },
  {
    key: 'citizenship',
    width: 14,
    required: false,
    description: 'Kewarganegaraan.',
    options: CITIZENSHIP_VALUES,
  },
  {
    key: 'child_number',
    width: 14,
    required: false,
    description: 'Anak ke- (bilangan bulat 1–20).',
  },
  {
    key: 'total_siblings',
    width: 14,
    required: false,
    description: 'Jumlah saudara kandung (0–20).',
  },
  {
    key: 'living_with',
    width: 16,
    required: false,
    description: 'Jenis tinggal.',
    options: LIVING_WITH_VALUES,
  },
  {
    key: 'transportation',
    width: 18,
    required: false,
    description: 'Moda transportasi ke sekolah.',
    options: TRANSPORTATION_VALUES,
  },
  {
    key: 'kk_address',
    width: 34,
    required: false,
    description: 'Alamat sesuai Kartu Keluarga (KK).',
  },
  {
    key: 'domicile_address',
    width: 34,
    required: false,
    description: 'Alamat domisili saat ini.',
  },

  // Opsional - Akademik & Kesiswaan
  {
    key: 'classroom_name',
    width: 18,
    required: false,
    description: 'Nama rombel aktif (pilih dari dropdown). Kosongkan bila belum ditempatkan.',
  },
  {
    key: 'status',
    width: 14,
    required: false,
    description: 'Status kesiswaan. Kosong = aktif.',
    options: STUDENT_STATUS_VALUES,
  },
  {
    key: 'enrollment_date',
    width: 16,
    required: false,
    description: 'Tanggal masuk sekolah format YYYY-MM-DD.',
  },
  {
    key: 'previous_school',
    width: 24,
    required: false,
    description: 'Asal sekolah sebelumnya (TK/RA/SD).',
  },
  {
    key: 'has_kip',
    width: 12,
    required: false,
    description: 'Penerima KIP/PIP (ya / tidak). Kosong = tidak.',
    options: YES_NO_OPTIONS,
  },
  {
    key: 'kip_number',
    width: 18,
    required: false,
    description: 'Nomor KIP/PIP (diisi bila has_kip = ya).',
  },

  // Opsional - Kesehatan & Minat
  {
    key: 'blood_type',
    width: 14,
    required: false,
    description: 'Golongan darah.',
    options: BLOOD_TYPE_VALUES,
  },
  {
    key: 'height_cm',
    width: 12,
    required: false,
    description: 'Tinggi badan dalam cm (50–220).',
  },
  {
    key: 'weight_kg',
    width: 12,
    required: false,
    description: 'Berat badan dalam kg (5–150, boleh desimal).',
  },
  {
    key: 'medical_history',
    width: 30,
    required: false,
    description: 'Riwayat kesehatan / alergi.',
  },
  {
    key: 'special_needs',
    width: 24,
    required: false,
    description: 'Kebutuhan khusus (bila ada).',
  },
  {
    key: 'hobby',
    width: 24,
    required: false,
    description: 'Hobi / minat murid.',
  },
  {
    key: 'special_notes',
    width: 34,
    required: false,
    description: 'Catatan khusus internal sekolah.',
  },
];

export const PARENT_TEMPLATE_COLUMNS: TemplateColumnDef[] = [
  // Wajib (2)
  {
    key: 'parent_name',
    width: 28,
    required: true,
    description: 'Nama lengkap orang tua / wali murid (minimal 3 karakter).',
  },
  {
    key: 'phone',
    width: 18,
    required: true,
    description: 'Nomor WhatsApp/HP aktif (minimal 9 karakter, unik). Format teks agar angka 0 tetap utuh.',
  },

  // Opsional - Akun & Data Pribadi
  {
    key: 'username',
    width: 20,
    required: false,
    description: 'Username login kustom (3–30 karakter). Kosong = pakai nomor HP.',
  },
  {
    key: 'email',
    width: 30,
    required: false,
    description: 'Email pribadi (opsional). Kosong = dibuatkan email internal otomatis.',
  },
  {
    key: 'gender',
    width: 10,
    required: false,
    description: 'L (laki-laki) atau P (perempuan).',
    options: GENDER_VALUES,
  },
  {
    key: 'nik',
    width: 22,
    required: false,
    description: 'NIK / No. KTP (16 digit angka, unik).',
  },
  {
    key: 'birth_place',
    width: 18,
    required: false,
    description: 'Tempat lahir.',
  },
  {
    key: 'birth_date',
    width: 14,
    required: false,
    description: 'Tanggal lahir format YYYY-MM-DD (contoh: 1985-04-20).',
  },
  {
    key: 'religion',
    width: 14,
    required: false,
    description: 'Agama.',
    options: RELIGION_VALUES,
  },
  {
    key: 'last_education',
    width: 18,
    required: false,
    description: 'Jenjang pendidikan terakhir.',
    options: PARENT_EDUCATION_VALUES,
  },
  {
    key: 'alternate_phone',
    width: 18,
    required: false,
    description: 'Nomor HP alternatif (minimal 9 karakter).',
  },
  {
    key: 'ktp_address',
    width: 34,
    required: false,
    description: 'Alamat sesuai KTP.',
  },
  {
    key: 'domicile_address',
    width: 34,
    required: false,
    description: 'Alamat domisili saat ini.',
  },

  // Opsional - Pekerjaan & Ekonomi
  {
    key: 'occupation',
    width: 24,
    required: false,
    description: 'Pekerjaan.',
  },
  {
    key: 'workplace',
    width: 26,
    required: false,
    description: 'Instansi / tempat kerja.',
  },
  {
    key: 'monthly_income',
    width: 22,
    required: false,
    description: 'Rentang penghasilan bulanan.',
    options: MONTHLY_INCOME_VALUES,
  },
  {
    key: 'notes',
    width: 34,
    required: false,
    description: 'Catatan internal admin (tidak ditampilkan ke wali murid).',
  },

  // Opsional - Relasi Anak
  {
    key: 'student_nis',
    width: 16,
    required: false,
    description: 'NIS murid yang sudah ada jika ingin langsung menautkan anak.',
  },
  {
    key: 'relationship',
    width: 14,
    required: false,
    description: 'Wajib diisi bila student_nis diisi.',
    options: PARENT_RELATIONSHIPS,
  },
  {
    key: 'is_primary',
    width: 14,
    required: false,
    description: 'Status wali utama untuk anak tersebut (ya / tidak). Kosong = ya.',
    options: YES_NO_OPTIONS,
  },
];

function getTeacherSampleRows(): string[][] {
  return [
    [
      '9876543210123456',
      'Abdullah',
      'abdullah@sdit-fajar.sch.id',
      '081298765431',
      'Mansur',
      'Ustadz',
      'S.Pd.I',
      'abdullah.m',
      'L',
      '3276010101900001',
      'Depok',
      '1990-05-12',
      'Islam',
      'menikah',
      'O',
      'Jl. Margonda Raya No. 10 Depok',
      'Jl. Margonda Raya No. 10 Depok',
      'Aisyah Rahma',
      'Istri',
      '081298765499',
      'aktif',
      'gty',
      '2020.001',
      '2020-07-15',
      'D4/S1',
      'Pendidikan Agama Islam',
      'UIN Syarif Hidayatullah',
      'Tahfidz & PAI',
      'ya',
      '123456789012',
      'Pengajar PAI dan pembimbing tahfidz.',
    ],
    [
      '8765432109876543',
      'Nurul',
      'nurul@sdit-fajar.sch.id',
      '081298765432',
      'Hidayah',
      'Ustadzah',
      'M.Pd',
      '',
      'P',
      '3276014202920002',
      'Bogor',
      '1992-08-20',
      'Islam',
      'belum_menikah',
      'A',
      'Jl. Raya Sawangan No. 25 Depok',
      'Jl. Raya Sawangan No. 25 Depok',
      'Budi Hidayat',
      'Ayah',
      '081298765488',
      'aktif',
      'gtt',
      '2022.014',
      '2022-07-11',
      'S2',
      'Pendidikan Dasar',
      'Universitas Negeri Jakarta',
      'Literasi & Tematik',
      'tidak',
      '',
      'Guru kelas rendah.',
    ],
  ];
}

function getStudentSampleRows(activeClassrooms: string[]): string[][] {
  const firstClass = activeClassrooms[0] ?? 'Kelas 1';
  const secondClass = activeClassrooms[1] ?? firstClass;
  return [
    [
      '20260101',
      'Ahmad Fatih Pratama',
      'L',
      'Depok',
      '2019-05-12',
      '0195432101',
      'Fatih',
      'fatih.2026',
      '3276011205190001',
      '3276010101180001',
      '3276-LU-12052019-0001',
      'Islam',
      'WNI',
      '1',
      '2',
      'orang_tua',
      'antar_jemput',
      'Jl. Margonda Raya No. 45 Depok',
      'Jl. Margonda Raya No. 45 Depok',
      firstClass,
      'aktif',
      '2026-07-13',
      'TK Islam Al-Fajar',
      'tidak',
      '',
      'O',
      '118',
      '22.5',
      'Tidak ada',
      '',
      'Membaca & Futsal',
      'Anak aktif dan suka bercerita.',
    ],
    [
      '20260102',
      'Fatimah Az-Zahra',
      'P',
      'Bogor',
      '2019-08-20',
      '0195432102',
      'Fatimah',
      '',
      '3276016008190002',
      '3276010101170002',
      '3276-LU-20082019-0002',
      'Islam',
      'WNI',
      '2',
      '2',
      'orang_tua',
      'jalan_kaki',
      'Jl. Raya Sawangan No. 12 Depok',
      'Jl. Raya Sawangan No. 12 Depok',
      secondClass,
      'aktif',
      '2026-07-13',
      'RA Nurul Iman',
      'ya',
      'KIP-20260002',
      'A',
      '115',
      '20.0',
      'Alergi debu ringan',
      '',
      'Menggambar',
      '',
    ],
  ];
}

function getParentSampleRows(): string[][] {
  return [
    [
      'Hendra Pratama',
      '081298765433',
      'hendra.p',
      'hendra@example.com',
      'L',
      '3276010101800001',
      'Jakarta',
      '1980-04-15',
      'Islam',
      'D4/S1',
      '081298765490',
      'Jl. Margonda Raya No. 45 Depok',
      'Jl. Margonda Raya No. 45 Depok',
      'Wiraswasta',
      'CV Pratama Mandiri',
      '5jt_10jt',
      'Aktif di komite sekolah.',
      '',
      '',
      'ya',
    ],
    [
      'Siti Aminah',
      '081298765434',
      '',
      '',
      'P',
      '3276014506850002',
      'Depok',
      '1985-06-21',
      'Islam',
      'SMA/SMK',
      '',
      'Jl. Raya Sawangan No. 12 Depok',
      'Jl. Raya Sawangan No. 12 Depok',
      'Ibu Rumah Tangga',
      '',
      'tidak_berpenghasilan',
      '',
      '',
      '',
      'ya',
    ],
  ];
}

function colIndexToLetter(index: number): string {
  let result = '';
  let n = index;
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

async function buildWorkbook(
  columns: TemplateColumnDef[],
  sampleRows: string[][],
  extraNotes: string[]
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Data');

  sheet.columns = columns.map((c) => ({
    header: c.key,
    key: c.key,
    width: c.width,
    style: { numFmt: '@' },
  }));

  const headerRow = sheet.getRow(1);
  headerRow.height = 24;
  columns.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.font = {
      bold: true,
      color: { argb: col.required ? 'FF1E3A8A' : 'FF0F172A' },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: col.required ? 'FFDBEAFE' : 'FFE2E8F0' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });

  sheet.views = [{ state: 'frozen', ySplit: 1 }];

  for (const rowValues of sampleRows) {
    const row = sheet.addRow(rowValues);
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.numFmt = '@';
    });
  }

  // Dropdown validation (memakai sheet Referensi jika daftar opsi > 220 karakter)
  let refSheet: ExcelJS.Worksheet | null = null;
  let refCol = 1;

  columns.forEach((col, idx) => {
    if (!col.options || col.options.length === 0) return;
    const inline = col.options.join(',');
    let formula: string;
    if (inline.length <= 220) {
      formula = `"${inline}"`;
    } else {
      if (!refSheet) {
        refSheet = workbook.addWorksheet('Referensi');
        refSheet.state = 'hidden';
      }
      const letter = colIndexToLetter(refCol);
      refSheet.getCell(1, refCol).value = col.key;
      col.options.forEach((opt, rowIdx) => {
        refSheet!.getCell(rowIdx + 2, refCol).value = opt;
      });
      formula = `Referensi!$${letter}$2:$${letter}$${col.options.length + 1}`;
      refCol += 1;
    }

    const colLetter = colIndexToLetter(idx + 1);
    for (let r = 2; r <= 1000; r++) {
      sheet.getCell(`${colLetter}${r}`).dataValidation = {
        type: 'list',
        allowBlank: true,
        formulae: [formula],
      };
    }
  });

  // Sheet Petunjuk lengkap
  const guide = workbook.addWorksheet('Petunjuk');
  guide.columns = [
    { header: 'Kolom', width: 28 },
    { header: 'Status', width: 12 },
    { header: 'Aturan & Pilihan Valid', width: 88 },
  ];
  const guideHeader = guide.getRow(1);
  guideHeader.font = { bold: true };
  guideHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };

  for (const col of columns) {
    const optionsHint =
      col.options && col.options.length > 0
        ? ` Pilihan: ${col.options.join(', ')}.`
        : '';
    guide.addRow([
      col.key,
      col.required ? 'Wajib' : 'Opsional',
      `${col.description}${optionsHint}`,
    ]);
  }

  guide.addRow([]);
  guide.addRow(['Keterangan Warna Header', 'Info', 'Header BIRU = kolom Wajib. Header ABU = kolom Opsional (boleh dikosongkan).']);
  guide.addRow(['Format Teks', 'Info', 'Seluruh kolom diformat teks (@) agar angka panjang (NIK/KK/NUPTK/NIS/HP) tidak berubah.']);
  for (const note of extraNotes) {
    guide.addRow(['Catatan', 'Penting', note]);
  }

  guide.views = [{ state: 'frozen', ySplit: 1 }];

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function buildCsv(columns: TemplateColumnDef[], sampleRows: string[][]): string {
  const header = columns.map((c) => escapeCsvCell(c.key)).join(',');
  const lines = sampleRows.map((row) => row.map((v) => escapeCsvCell(v)).join(','));
  return `${header}\n${lines.join('\n')}\n`;
}

export function getStudentColumns(activeClassrooms: string[]): TemplateColumnDef[] {
  const validRooms = activeClassrooms.filter((n) => n.trim().length > 0);
  return STUDENT_TEMPLATE_COLUMNS.map((col) =>
    col.key === 'classroom_name' && validRooms.length > 0
      ? {
          ...col,
          options: validRooms,
          description: `Nama rombel aktif pada tahun ajaran berjalan. Kosongkan bila belum ditempatkan.`,
        }
      : col
  );
}

export async function buildTeacherWorkbook(): Promise<Buffer> {
  return buildWorkbook(TEACHER_TEMPLATE_COLUMNS, getTeacherSampleRows(), [
    'Jangan ubah atau hapus baris judul pada sheet Data. Maksimal 1.000 baris (maks. 5 MB) per berkas.',
    'Hapus 2 baris contoh di atas sebelum mengisi data asli, atau ganti isinya dengan data baru.',
    'NUPTK, email, username, NIY, atau NIK yang sudah terdaftar akan ditolak saat pemeriksaan.',
    'Kata sandi awal dibuat acak dan dapat diunduh sekali setelah import berhasil.',
  ]);
}

export async function buildStudentWorkbook(activeClassrooms: string[]): Promise<Buffer> {
  return buildWorkbook(
    getStudentColumns(activeClassrooms),
    getStudentSampleRows(activeClassrooms),
    [
      'Jangan ubah atau hapus baris judul pada sheet Data. Maksimal 1.000 baris (maks. 5 MB) per berkas.',
      'Hapus 2 baris contoh di atas sebelum mengisi data asli, atau ganti isinya dengan data baru.',
      'NIS, NISN, username, atau NIK yang sudah terdaftar akan ditolak saat pemeriksaan.',
      'Kata sandi awal murid mengikuti pola tempatlahir + DDMMYYYY (wajib diganti saat login pertama).',
    ]
  );
}

export async function buildParentWorkbook(): Promise<Buffer> {
  return buildWorkbook(PARENT_TEMPLATE_COLUMNS, getParentSampleRows(), [
    'Jangan ubah atau hapus baris judul pada sheet Data. Maksimal 1.000 baris (maks. 5 MB) per berkas.',
    'Hapus 2 baris contoh di atas sebelum mengisi data asli, atau ganti isinya dengan data baru.',
    'Kosongkan student_nis jika hanya ingin membuat akun wali (anak bisa ditautkan manual di Data Wali Murid).',
    'Jika student_nis diisi, kolom relationship wajib diisi. Nomor HP, username, email, atau NIK duplikat akan ditolak.',
    'Kata sandi awal dibuat acak dan dapat diunduh sekali setelah import berhasil.',
  ]);
}

export function buildTeacherCsv(): string {
  return buildCsv(TEACHER_TEMPLATE_COLUMNS, getTeacherSampleRows());
}

export function buildStudentCsv(activeClassrooms: string[]): string {
  return buildCsv(getStudentColumns(activeClassrooms), getStudentSampleRows(activeClassrooms));
}

export function buildParentCsv(): string {
  return buildCsv(PARENT_TEMPLATE_COLUMNS, getParentSampleRows());
}
