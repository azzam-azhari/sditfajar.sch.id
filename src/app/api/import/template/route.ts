import { NextRequest, NextResponse } from 'next/server';
import ExcelJS from 'exceljs';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Template Excel import murid: sheet Data (kolom teks agar NIS/tanggal tidak berubah) + sheet Petunjuk. */
async function studentWorkbook(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Data');
  const columns = [
    { key: 'nis', width: 14 },
    { key: 'name', width: 28 },
    { key: 'gender', width: 10 },
    { key: 'birth_place', width: 18 },
    { key: 'birth_date', width: 14 },
    { key: 'address', width: 38 },
    { key: 'classroom_name', width: 22 },
  ];
  sheet.columns = columns.map((c) => ({ header: c.key, key: c.key, width: c.width, style: { numFmt: '@' } }));
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.addRow(['20260101', 'Ahmad Fatih Pratama', 'L', 'Depok', '2019-05-12', 'Jl. Margonda Raya No. 45 Depok', '1-A Abu Bakar']);
  sheet.addRow(['20260102', 'Fatimah Az-Zahra', 'P', 'Bogor', '2019-08-20', 'Jl. Raya Sawangan No. 12 Depok', '1-A Abu Bakar']);
  for (let row = 2; row <= 1000; row++) {
    sheet.getCell(`C${row}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"L,P"'] };
  }

  const guide = workbook.addWorksheet('Petunjuk');
  guide.columns = [{ width: 18 }, { width: 80 }];
  guide.addRows([
    ['Kolom', 'Aturan'],
    ['nis', 'Wajib. Angka, minimal 4 digit, unik. Kolom berformat teks agar angka 0 di depan tidak hilang.'],
    ['name', 'Wajib. Nama lengkap, minimal 3 karakter.'],
    ['gender', 'Wajib. L (laki-laki) atau P (perempuan).'],
    ['birth_place', 'Wajib. Tempat lahir.'],
    ['birth_date', 'Wajib. Format YYYY-MM-DD, contoh 2019-05-12.'],
    ['address', 'Opsional. Alamat tinggal.'],
    ['classroom_name', 'Opsional. Harus persis sama dengan nama rombel pada tahun ajaran aktif; kosongkan bila belum ditempatkan.'],
    [],
    ['Catatan', 'Jangan ubah atau hapus baris judul pada sheet Data. Maksimal 1000 baris per berkas. Murid yang NIS-nya sudah terdaftar akan ditolak.'],
  ]);
  guide.getRow(1).font = { bold: true };

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

/** Template Excel import guru: semua kolom teks agar NUPTK 16 digit tidak berubah jadi notasi ilmiah. */
async function teacherWorkbook(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Data');
  const columns = [
    { key: 'nuptk', width: 22 },
    { key: 'name', width: 30 },
    { key: 'email', width: 32 },
    { key: 'phone', width: 16 },
  ];
  sheet.columns = columns.map((c) => ({ header: c.key, key: c.key, width: c.width, style: { numFmt: '@' } }));
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.addRow(['9876543210123456', 'Ustadz Abdullah S.Pd.I', 'abdullah@sdit-fajar.sch.id', '081298765431']);
  sheet.addRow(['8765432109876543', 'Ustadzah Nurul Hidayah M.Pd', 'nurul@sdit-fajar.sch.id', '081298765432']);

  const guide = workbook.addWorksheet('Petunjuk');
  guide.columns = [{ width: 18 }, { width: 80 }];
  guide.addRows([
    ['Kolom', 'Aturan'],
    ['nuptk', 'Wajib. 16 digit angka, unik. Kolom berformat teks agar angka tidak berubah.'],
    ['name', 'Wajib. Nama lengkap beserta gelar, minimal 3 karakter.'],
    ['email', 'Wajib. Email aktif dan unik; dipakai untuk login.'],
    ['phone', 'Wajib. Nomor WhatsApp/HP, minimal 9 karakter.'],
    [],
    ['Catatan', 'Jangan ubah atau hapus baris judul pada sheet Data. Maksimal 1000 baris per berkas. NUPTK atau email yang sudah terdaftar akan ditolak. Kata sandi awal dibuat acak dan dapat diunduh setelah import.'],
  ]);
  guide.getRow(1).font = { bold: true };

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

/** Template Excel import wali murid: hanya akun wali; anak ditautkan manual di dashboard. */
async function parentWorkbook(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Data');
  const columns = [
    { key: 'parent_name', width: 28 },
    { key: 'phone', width: 16 },
    { key: 'email', width: 30 },
    { key: 'occupation', width: 22 },
    { key: 'address', width: 38 },
  ];
  sheet.columns = columns.map((c) => ({ header: c.key, key: c.key, width: c.width, style: { numFmt: '@' } }));
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.addRow(['Hendra Pratama', '081298765433', 'hendra@example.com', 'Wiraswasta', 'Jl. Margonda Raya No. 45 Depok']);
  sheet.addRow(['Siti Aminah', '081298765434', '', 'Guru', 'Jl. Raya Sawangan No. 12 Depok']);

  const guide = workbook.addWorksheet('Petunjuk');
  guide.columns = [{ width: 18 }, { width: 80 }];
  guide.addRows([
    ['Kolom', 'Aturan'],
    ['parent_name', 'Wajib. Nama orang tua/wali, minimal 3 karakter.'],
    ['phone', 'Wajib. Nomor WhatsApp/HP, minimal 9 karakter; dipakai sebagai ID login dan harus unik. Kolom berformat teks agar angka 0 di depan tidak hilang.'],
    ['email', 'Opsional. Bila kosong, sistem membuat email internal dari nomor HP.'],
    ['occupation', 'Opsional. Pekerjaan.'],
    ['address', 'Opsional. Alamat domisili.'],
    [],
    ['Catatan', 'Berkas ini hanya membuat akun wali murid. Menautkan anak dilakukan manual di halaman Data Wali Murid (tombol Tautkan Anak). Jangan ubah baris judul. Maksimal 1000 baris. Nomor yang sudah terdaftar akan ditolak. Kata sandi awal dibuat acak dan dapat diunduh setelah import.'],
  ]);
  guide.getRow(1).font = { bold: true };

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const type = searchParams.get('type') || 'siswa';

  const workbooks = { siswa: studentWorkbook, guru: teacherWorkbook, wali_murid: parentWorkbook } as const;
  if (type in workbooks && searchParams.get('format') === 'xlsx') {
    const buffer = await workbooks[type as keyof typeof workbooks]();
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': XLSX_TYPE,
        'Content-Disposition': `attachment; filename="template_import_${type}.xlsx"`,
      },
    });
  }

  let csvContent = '';
  let filename = '';

  if (type === 'siswa') {
    filename = 'template_import_siswa.csv';
    csvContent = `nis,name,gender,birth_place,birth_date,address,classroom_name
20260101,Ahmad Fatih Pratama,L,Depok,2019-05-12,Jl. Margonda Raya No. 45 Depok,1-A Abu Bakar
20260102,Fatimah Az-Zahra,P,Bogor,2019-08-20,Jl. Raya Sawangan No. 12 Depok,1-A Abu Bakar
20260103,Muhammad Rayyan,L,Jakarta,2019-03-15,Komp. Griya Fajar Indah Blok B3,1-B Umar
`;
  } else if (type === 'guru') {
    filename = 'template_import_guru.csv';
    csvContent = `nuptk,name,email,phone
9876543210123456,Ustadz Abdullah S.Pd.I,abdullah@sdit-fajar.sch.id,081298765431
8765432109876543,Ustadzah Nurul Hidayah M.Pd,nurul@sdit-fajar.sch.id,081298765432
`;
  } else if (type === 'wali_murid') {
    filename = 'template_import_wali_murid.csv';
    csvContent = `parent_name,phone,email,relationship,student_nis
Hendra Pratama,081298765433,hendra@example.com,Ayah,20260101
Siti Aminah,081298765434,siti@example.com,Ibu,20260102
`;
  } else {
    return new NextResponse('Tipe template tidak dikenali.', { status: 400 });
  }

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
