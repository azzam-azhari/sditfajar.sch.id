import { describe, expect, it } from 'vitest';
import { loginSchema } from './auth.schema';
import { bankAccountSchema, invoiceCreateSchema, paymentProofSchema, rejectProofSchema } from './payment.schema';
import { teacherCsvRowSchema } from './import.schema';
import { createStaffUserSchema } from './super-admin.schema';
import { checkoutSchema, tahfidzRecordSchema, tahsinRecordSchema, tahsinStudentSchema, tilawahRecordSchema } from './fase6.schema';
import { countAyatInRange, nextReadingStart } from '@/constants/quran';
import { assignmentSchema, scheduleSchema, scheduleUpdateSchema, teacherAttendanceSchema } from './lms.schema';
import { ageInYears, publicRegistrationSchema } from './spmb.schema';
import { linkParentStudentSchema } from './parent.schema';
import { assignTeacherPositionSchema, createPositionSchema, updatePositionSchema } from './position.schema';
import { classroomSchema } from './academic.schema';
import { PERMISSIONS, PERMISSION_LABELS, PERMISSION_ROUTE_HINTS } from '@/constants/permissions';
import { leaveRequestSchema, reviewLeaveSchema } from './leave.schema';

const ID = '3f2b8c1e-5d4a-4c3b-9a2e-1f0d7c6b5a49';
const SEED_ID = '00000000-0000-0000-0000-000000000004'; // ID seed berpola tetap harus tetap diterima

describe('loginSchema', () => {
  it.each(['990001', '0812 3456 7890', '+62 (812) 3456-7890', 'admin@sditfajar.sch.id'])('menerima identitas %s', (identifier) => {
    expect(loginSchema.safeParse({ identifier, password: 'rahasia123' }).success).toBe(true);
  });

  it.each(["a,b.or(role.eq.admin)", "x'; drop", 'nama"kutip', '<script>'])('menolak karakter sintaks filter: %s', (identifier) => {
    expect(loginSchema.safeParse({ identifier, password: 'rahasia123' }).success).toBe(false);
  });
});

describe('pembayaran', () => {
  const proof = { invoice_id: ID, amount: 350000, transfer_date: '2026-11-22', sender_name: 'QA Wali', sender_bank: 'BCA' };

  it('bukti transfer valid; ID seed diterima', () => {
    expect(paymentProofSchema.safeParse(proof).success).toBe(true);
    expect(paymentProofSchema.safeParse({ ...proof, invoice_id: SEED_ID }).success).toBe(true);
  });

  it('menolak nominal nol dan nama pengirim terlalu pendek', () => {
    expect(paymentProofSchema.safeParse({ ...proof, amount: 0 }).success).toBe(false);
    expect(paymentProofSchema.safeParse({ ...proof, sender_name: 'AB' }).success).toBe(false);
  });

  it('tagihan SPP wajib bulan & tahun buku', () => {
    const base = { target: 'classroom', classroom_id: ID, type: 'spp', title: 'SPP Nov', amount: 350000, due_date: '2026-11-30' } as const;
    expect(invoiceCreateSchema.safeParse(base).success).toBe(false);
    expect(invoiceCreateSchema.safeParse({ ...base, billing_month: 11, billing_year: 2026 }).success).toBe(true);
  });

  it('tagihan untuk murid wajib memilih murid', () => {
    const r = invoiceCreateSchema.safeParse({ target: 'student', type: 'lainnya', title: 'Iuran', amount: 50000, due_date: '2026-11-30' });
    expect(r.success).toBe(false);
  });

  it('penolakan bukti wajib alasan ≥ 5 karakter', () => {
    expect(rejectProofSchema.safeParse({ proof_id: ID, reason: 'buram' }).success).toBe(true);
    expect(rejectProofSchema.safeParse({ proof_id: ID, reason: 'no' }).success).toBe(false);
  });

  it('nomor rekening hanya angka/spasi/strip', () => {
    expect(bankAccountSchema.safeParse({ bank: 'BSI', account_number: '7000 000 001', account_name: 'Yayasan' }).success).toBe(true);
    expect(bankAccountSchema.safeParse({ bank: 'BSI', account_number: '70abc', account_name: 'Yayasan' }).success).toBe(false);
  });
});

describe('NUPTK guru', () => {
  const row = { nuptk: '9900000000000001', name: 'Ustadz Uji', email: 'uji@sditfajar.sch.id', phone: '081299000001' };

  it.each([
    ['9900000000000001', true],
    ['990000000000001', false],
    ['99000000000000012', false],
    ['99000000000000AB', false],
    ['', false],
  ])('import CSV NUPTK "%s" -> %s', (nuptk, ok) => {
    expect(teacherCsvRowSchema.safeParse({ ...row, nuptk }).success).toBe(ok);
  });

  it('akun guru baru wajib NUPTK 16 digit; akun admin tidak', () => {
    const staff = { name: 'Ustadz Uji', email: 'uji@sditfajar.sch.id', role: 'guru' } as const;
    expect(createStaffUserSchema.safeParse(staff).success).toBe(false);
    expect(createStaffUserSchema.safeParse({ ...staff, nuptk: '9900000000000001' }).success).toBe(true);
    expect(createStaffUserSchema.safeParse({ ...staff, role: 'admin' }).success).toBe(true);
  });
});

describe('tahfidz & marketplace', () => {
  const rec = { student_id: ID, surah_number: 78, ayat_start: 1, ayat_end: 10, predicate: 'mumtaz', record_date: '2026-11-22' };

  it('ayat selesai tidak boleh lebih kecil dari ayat mulai', () => {
    expect(tahfidzRecordSchema.safeParse(rec).success).toBe(true);
    expect(tahfidzRecordSchema.safeParse({ ...rec, ayat_start: 11 }).success).toBe(false);
  });

  it('nomor surah 1–114', () => {
    expect(tahfidzRecordSchema.safeParse({ ...rec, surah_number: 115 }).success).toBe(false);
  });

  it('checkout menolak keranjang kosong dan kuantitas 0', () => {
    expect(checkoutSchema.safeParse({ student_id: ID, items: [] }).success).toBe(false);
    expect(checkoutSchema.safeParse({ student_id: ID, items: [{ product_id: ID, quantity: 0 }] }).success).toBe(false);
    expect(checkoutSchema.safeParse({ student_id: ID, items: [{ product_id: ID, quantity: 2 }] }).success).toBe(true);
  });
});

describe('nilai & tahsin', () => {
  const tfz = { student_id: ID, surah_number: 78, ayat_start: 1, ayat_end: 10, predicate: 'mumtaz', record_date: '2026-11-22' };
  const tsn = { student_id: ID, level: 'jilid_3', page_start: 10, page_end: 12, predicate: 'jayyid', record_date: '2026-11-22' };

  it('nilai aspek opsional, bilangan bulat 0–100', () => {
    const ok = tahfidzRecordSchema.safeParse(tfz);
    expect(ok.success && ok.data.score_tajwid).toBe(null);
    expect(tahfidzRecordSchema.safeParse({ ...tfz, score_tajwid: 85, score_makhraj: 0, score_kelancaran: 100 }).success).toBe(true);
    expect(tahfidzRecordSchema.safeParse({ ...tfz, score_tajwid: 101 }).success).toBe(false);
    expect(tahfidzRecordSchema.safeParse({ ...tfz, score_makhraj: -1 }).success).toBe(false);
    expect(tahsinRecordSchema.safeParse({ ...tsn, score_kelancaran: 80.5 }).success).toBe(false);
  });

  it('tahsin: jilid valid dan halaman selesai ≥ halaman mulai', () => {
    expect(tahsinRecordSchema.safeParse(tsn).success).toBe(true);
    expect(tahsinRecordSchema.safeParse({ ...tsn, level: 'alquran' }).success).toBe(true);
    expect(tahsinRecordSchema.safeParse({ ...tsn, level: 'jilid_7' }).success).toBe(false);
    expect(tahsinRecordSchema.safeParse({ ...tsn, page_end: 9 }).success).toBe(false);
    expect(tahsinRecordSchema.safeParse({ ...tsn, page_start: 0 }).success).toBe(false);
  });

  it('bacaan (tilawah): rentang surah+ayat valid, boleh lintas surah', () => {
    const tlw = { student_id: ID, surah_start: 78, ayat_start: 1, surah_end: 78, ayat_end: 40, predicate: 'jayyid', record_date: '2026-11-22' };
    expect(tilawahRecordSchema.safeParse(tlw).success).toBe(true);
    expect(tilawahRecordSchema.safeParse({ ...tlw, ayat_start: 30, surah_end: 79, ayat_end: 15 }).success).toBe(true);
    // An-Naba hanya 40 ayat
    expect(tilawahRecordSchema.safeParse({ ...tlw, ayat_end: 41 }).success).toBe(false);
    expect(tilawahRecordSchema.safeParse({ ...tlw, ayat_start: 41 }).success).toBe(false);
    // Rentang mundur ditolak
    expect(tilawahRecordSchema.safeParse({ ...tlw, ayat_start: 10, ayat_end: 9 }).success).toBe(false);
    expect(tilawahRecordSchema.safeParse({ ...tlw, surah_start: 79, ayat_start: 1, surah_end: 78 }).success).toBe(false);
    expect(tilawahRecordSchema.safeParse({ ...tlw, surah_end: 115 }).success).toBe(false);
  });

  it('helper bacaan: hitung ayat lintas surah dan titik mulai berikutnya', () => {
    expect(countAyatInRange(78, 1, 78, 40)).toBe(40);
    expect(countAyatInRange(78, 31, 79, 5)).toBe(15); // 10 ayat An-Naba + 5 An-Nazi'at
    expect(countAyatInRange(78, 10, 78, 9)).toBe(0);
    expect(nextReadingStart(78, 12)).toEqual({ surah: 78, ayat: 13 });
    expect(nextReadingStart(78, 40)).toEqual({ surah: 79, ayat: 1 });
    expect(nextReadingStart(114, 6)).toEqual({ surah: 1, ayat: 1 });
  });

  it('tambah murid binaan: replace default false', () => {
    const r = tahsinStudentSchema.safeParse({ student_id: ID });
    expect(r.success && r.data.replace).toBe(false);
    expect(tahsinStudentSchema.safeParse({ student_id: 'bukan-uuid' }).success).toBe(false);
  });
});

describe('LMS', () => {
  const asg = {
    title: 'Tugas Pecahan',
    description: 'Kerjakan soal 1-10',
    subject_id: ID,
    classroom_id: ID,
    semester_id: ID,
    due_at: '2026-11-30T23:59:00+07:00',
    status: 'published',
  } as const;

  it('tugas valid dengan zona waktu', () => {
    expect(assignmentSchema.safeParse(asg).success).toBe(true);
  });

  it('menolak toleransi terlambat negatif dan due_at tanpa zona waktu', () => {
    expect(assignmentSchema.safeParse({ ...asg, late_tolerance_minutes: -5 }).success).toBe(false);
    expect(assignmentSchema.safeParse({ ...asg, due_at: '2026-11-30 23:59' }).success).toBe(false);
  });
});

describe('SPMB formulir pendaftaran', () => {
  const birthDateForAge = (age: number) => {
    const d = new Date();
    return `${d.getFullYear() - age}-01-01`;
  };
  const valid = {
    admission_wave_id: ID,
    student_name: 'Muhammad Azzam',
    nickname: 'Azzam',
    birth_place: 'Depok',
    birth_date: birthDateForAge(7),
    gender: 'L',
    total_siblings: 2,
    child_number: 1,
    phone: '0812 3456 7890',
    address: 'Jl. Raya Bogor RT 01/02, Jatijajar, Tapos',
    hobby: 'Membaca',
    achievements: '-',
    medical_history: '-',
    father_name: 'Ahmad Fauzi',
    father_education: 'S1/S2/S3',
    father_occupation: 'Wiraswasta',
    mother_name: 'Siti Rahmah',
    mother_education: 'SMA/SMK/MA',
    mother_occupation: 'Ibu Rumah Tangga',
    parent_address: 'Jl. Raya Bogor RT 01/02, Jatijajar, Tapos',
  };

  it('menerima data lengkap', () => {
    expect(publicRegistrationSchema.safeParse(valid).success).toBe(true);
  });

  it.each([3, 13])('menolak usia %i tahun (di luar 4–12)', (age) => {
    expect(publicRegistrationSchema.safeParse({ ...valid, birth_date: birthDateForAge(age) }).success).toBe(false);
  });

  it.each(['nickname', 'hobby', 'achievements', 'medical_history', 'parent_address', 'mother_occupation'])(
    'mewajibkan %s',
    (field) => {
      expect(publicRegistrationSchema.safeParse({ ...valid, [field]: '' }).success).toBe(false);
    }
  );

  it('menolak pendidikan di luar pilihan', () => {
    expect(publicRegistrationSchema.safeParse({ ...valid, father_education: 'SMA' }).success).toBe(false);
  });

  it('menghitung usia penuh dengan memperhatikan tanggal ulang tahun', () => {
    expect(ageInYears('2019-11-26', new Date(2026, 10, 25))).toBe(6);
    expect(ageInYears('2019-11-25', new Date(2026, 10, 25))).toBe(7);
  });
});

describe('tautan wali murid ke anak', () => {
  const valid = { parent_id: ID, student_id: SEED_ID, relationship: 'Ayah' };

  it('menerima tautan valid', () => {
    expect(linkParentStudentSchema.safeParse(valid).success).toBe(true);
  });

  it('menolak hubungan di luar pilihan', () => {
    expect(linkParentStudentSchema.safeParse({ ...valid, relationship: 'Paman' }).success).toBe(false);
  });

  it.each(['parent_id', 'student_id'])('menolak %s yang bukan UUID', (field) => {
    expect(linkParentStudentSchema.safeParse({ ...valid, [field]: '1; drop table' }).success).toBe(false);
  });
});

describe('position schemas', () => {
  const base = { name: 'Operator Sekolah', category: 'administrasi', description: null, is_active: true, permissions: ['jabatan.kelola'] };

  it('menerima jabatan baru dengan kode snake_case dan permission dikenal', () => {
    expect(createPositionSchema.safeParse({ code: 'operator_sekolah', ...base }).success).toBe(true);
  });

  it.each(['Operator', 'operator sekolah', '1operator', 'op-x', 'ab'])('menolak kode jabatan %s', (code) => {
    expect(createPositionSchema.safeParse({ code, ...base }).success).toBe(false);
  });

  it('menerima jabatan tanpa permissions (hak akses tidak diubah, untuk selain super admin)', () => {
    const withoutPermissions = { name: base.name, category: base.category, description: base.description, is_active: base.is_active };
    const created = createPositionSchema.safeParse({ code: 'operator_sekolah', ...withoutPermissions });
    const updated = updatePositionSchema.safeParse({ id: ID, ...withoutPermissions });
    expect(created.success && created.data.permissions).toBe(undefined);
    expect(updated.success && updated.data.permissions).toBe(undefined);
  });

  it('menolak permission yang tidak ada di katalog', () => {
    expect(createPositionSchema.safeParse({ code: 'operator_sekolah', ...base, permissions: ['hapus.semua'] }).success).toBe(false);
  });

  it('update tidak menerima perubahan kode (field dibuang)', () => {
    const parsed = updatePositionSchema.safeParse({ id: ID, code: 'ganti', ...base });
    expect(parsed.success).toBe(true);
    expect(parsed.success && 'code' in parsed.data).toBe(false);
  });

  it('menerima permission presensi.kelola dan periode.kelola serta seluruh permission punya label dan petunjuk rute', () => {
    expect(
      createPositionSchema.safeParse({
        code: 'wakasek_kepegawaian',
        ...base,
        permissions: ['presensi.kelola', 'periode.kelola'],
      }).success
    ).toBe(true);

    for (const perm of PERMISSIONS) {
      expect(PERMISSION_LABELS[perm].trim().length).toBeGreaterThan(0);
      expect(PERMISSION_ROUTE_HINTS[perm].trim().length).toBeGreaterThan(0);
    }
  });

  it('penugasan jabatan menerima rombel/tahun ajaran kosong', () => {
    expect(assignTeacherPositionSchema.safeParse({ teacher_id: ID, position_id: SEED_ID, classroom_id: null, academic_year_id: null }).success).toBe(true);
    expect(assignTeacherPositionSchema.safeParse({ teacher_id: ID, position_id: 'none' }).success).toBe(false);
  });
});

describe('teacherAttendanceSchema', () => {
  it('keterangan opsional, maksimal 200 karakter', () => {
    expect(teacherAttendanceSchema.safeParse({ session: 'check_in' }).success).toBe(true);
    expect(teacherAttendanceSchema.safeParse({ session: 'check_out', note: 'Rapat selesai lebih awal' }).success).toBe(true);
    expect(teacherAttendanceSchema.safeParse({ session: 'check_in', note: 'x'.repeat(201) }).success).toBe(false);
  });

  it('menolak sesi tidak dikenal', () => {
    expect(teacherAttendanceSchema.safeParse({ session: 'lunch' }).success).toBe(false);
  });
});

describe('perizinan guru', () => {
  const valid = {
    category: 'sakit',
    reason: 'Demam tinggi, istirahat sesuai saran dokter',
    start_date: '2026-12-07',
    end_date: '2026-12-08',
    time_zone: 'WIB',
    substitute_teacher_id: ID,
  };

  it('menerima pengajuan lengkap, termasuk satu hari', () => {
    expect(leaveRequestSchema.safeParse(valid).success).toBe(true);
    expect(leaveRequestSchema.safeParse({ ...valid, end_date: valid.start_date }).success).toBe(true);
  });

  it('menolak tanggal selesai sebelum tanggal mulai', () => {
    const res = leaveRequestSchema.safeParse({ ...valid, end_date: '2026-12-06' });
    expect(res.success).toBe(false);
    expect(res.error?.flatten().fieldErrors.end_date).toBeDefined();
  });

  it('membatasi satu pengajuan maksimal 90 hari', () => {
    // 2026-12-07 s.d. 2027-03-06 = 90 hari (inklusif), 2027-03-07 = 91 hari.
    expect(leaveRequestSchema.safeParse({ ...valid, end_date: '2027-03-06' }).success).toBe(true);
    const res = leaveRequestSchema.safeParse({ ...valid, end_date: '2027-03-07' });
    expect(res.success).toBe(false);
    expect(res.error?.flatten().fieldErrors.end_date).toBeDefined();
  });

  it('menolak kategori, zona waktu, keterangan, dan guru pengganti yang tidak valid', () => {
    expect(leaveRequestSchema.safeParse({ ...valid, category: 'libur' }).success).toBe(false);
    expect(leaveRequestSchema.safeParse({ ...valid, time_zone: 'UTC' }).success).toBe(false);
    expect(leaveRequestSchema.safeParse({ ...valid, reason: 'ok' }).success).toBe(false);
    expect(leaveRequestSchema.safeParse({ ...valid, substitute_teacher_id: '' }).success).toBe(false);
  });

  it('keputusan hanya approved/rejected', () => {
    expect(reviewLeaveSchema.safeParse({ id: ID, decision: 'approved' }).success).toBe(true);
    expect(reviewLeaveSchema.safeParse({ id: ID, decision: 'rejected', note: 'Mohon lampirkan surat dokter' }).success).toBe(true);
    expect(reviewLeaveSchema.safeParse({ id: ID, decision: 'cancelled' }).success).toBe(false);
  });
});

describe('classroomSchema', () => {
  const base = {
    class_id: ID,
    academic_year_id: SEED_ID,
    name: '1-A Abu Bakar',
  };

  it('menerima rombel dengan homeroom_teacher_id kosong, null, atau UUID valid', () => {
    expect(classroomSchema.safeParse(base).success).toBe(true);
    expect(classroomSchema.safeParse({ ...base, homeroom_teacher_id: null }).success).toBe(true);
    expect(classroomSchema.safeParse({ ...base, homeroom_teacher_id: ID }).success).toBe(true);
  });

  it('menolak homeroom_teacher_id bukan UUID', () => {
    expect(classroomSchema.safeParse({ ...base, homeroom_teacher_id: 'bukan-uuid' }).success).toBe(false);
  });

  it('menerima flag transfer_homeroom boolean opsional', () => {
    expect(classroomSchema.safeParse({ ...base, homeroom_teacher_id: ID, transfer_homeroom: true }).success).toBe(true);
    expect(classroomSchema.safeParse({ ...base, homeroom_teacher_id: ID, transfer_homeroom: false }).success).toBe(true);
  });

  it('menerima facility_id kosong, null, atau UUID valid dan menolak bukan UUID', () => {
    expect(classroomSchema.safeParse({ ...base, facility_id: null }).success).toBe(true);
    expect(classroomSchema.safeParse({ ...base, facility_id: ID }).success).toBe(true);
    expect(classroomSchema.safeParse({ ...base, facility_id: 'bukan-uuid' }).success).toBe(false);
  });
});

describe('scheduleSchema & scheduleUpdateSchema', () => {
  const base = {
    classroom_id: ID,
    subject_id: SEED_ID,
    teacher_id: ID,
    semester_id: SEED_ID,
    day_of_week: 1,
    start_time: '07:30',
    end_time: '08:40',
  };

  it('menerima facility_id kosong, null, atau UUID valid dan menormalisasi ke null', () => {
    const empty = scheduleSchema.safeParse(base);
    expect(empty.success).toBe(true);
    if (empty.success) expect(empty.data.facility_id).toBeNull();

    const withNull = scheduleSchema.safeParse({ ...base, facility_id: null });
    expect(withNull.success).toBe(true);
    if (withNull.success) expect(withNull.data.facility_id).toBeNull();

    const withId = scheduleSchema.safeParse({ ...base, facility_id: ID });
    expect(withId.success).toBe(true);
    if (withId.success) expect(withId.data.facility_id).toBe(ID);

    const upd = scheduleUpdateSchema.safeParse({ ...base, id: ID, facility_id: ID });
    expect(upd.success).toBe(true);
    if (upd.success) expect(upd.data.facility_id).toBe(ID);
  });

  it('menolak facility_id bukan UUID', () => {
    expect(scheduleSchema.safeParse({ ...base, facility_id: 'ruang-kelas-1' }).success).toBe(false);
    expect(scheduleUpdateSchema.safeParse({ ...base, id: ID, facility_id: 'ruang-kelas-1' }).success).toBe(false);
  });
});
