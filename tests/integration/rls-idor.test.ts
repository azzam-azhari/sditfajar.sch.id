import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { anon, createTempUser, qaFixtures, removeTempUsers, service, signIn, type TempUser } from './setup';

/**
 * Uji isolasi data (RLS) dan IDOR. Sasaran: data milik QA Murid Satu / QA Wali Satu.
 * Penyerang: murid lain, wali lain, guru tanpa penugasan, admin (untuk pelunasan), tamu.
 * Setiap uji "ditolak" dipasangkan dengan kontrol positif bahwa pemilik memang bisa membaca.
 */

let fx: Awaited<ReturnType<typeof qaFixtures>>;
let muridQa: SupabaseClient;
let waliQa: SupabaseClient;
let muridSeed: SupabaseClient;
let waliSeed: SupabaseClient;
let guruSiti: SupabaseClient;
let admin: SupabaseClient;

const temps: TempUser[] = [];

beforeAll(async () => {
  fx = await qaFixtures();
  [muridQa, waliQa, guruSiti, admin] = await Promise.all([
    signIn('muridQa'),
    signIn('waliQa'),
    signIn('guruSiti'),
    signIn('admin'),
  ]);
  const muridAttacker = await createTempUser('murid');
  const waliAttacker = await createTempUser('wali_murid');
  temps.push(muridAttacker, waliAttacker);
  muridSeed = muridAttacker.client;
  waliSeed = waliAttacker.client;
});

afterAll(async () => {
  await removeTempUsers(temps);
});

const countRows = async (client: SupabaseClient, table: string, column: string, value: string) => {
  const { data, error } = await client.from(table).select('id').eq(column, value);
  return { n: data?.length ?? 0, error };
};

describe('Tamu (anon)', () => {
  it.each(['student_registration_applications', 'profiles', 'students', 'payment_invoices', 'grades', 'payment_proofs', 'payment_settings', 'school_facilities', 'school_sops', 'school_guest_books', 'school_inventory_items', 'extracurricular_members', 'extracurricular_attendances', 'teacher_duty_schedules', 'student_duty_schedules', 'school_meetings', 'meeting_minutes', 'meeting_attendances', 'meeting_follow_ups'])(
    'tidak dapat membaca %s',
    async (table) => {
      const { data } = await anon.from(table).select('*').limit(5);
      expect(data ?? []).toHaveLength(0);
    }
  );

  it('tidak dapat mengunduh dokumen SPMB, materi, atau bukti transfer', async () => {
    if (fx.regDocPath) expect((await anon.storage.from('registration-files').download(fx.regDocPath)).error).not.toBeNull();
    if (fx.material?.file_path) expect((await anon.storage.from('lms-files').download(fx.material.file_path)).error).not.toBeNull();
    if (fx.proof) expect((await anon.storage.from('payment-files').download(fx.proof.file_path)).error).not.toBeNull();
  });
});

describe('Murid lain (IDOR nilai, tugas, hafalan)', () => {
  it.each([
    ['grades', 'student_id'],
    ['assignment_submissions', 'student_id'],
    ['tahfidz_records', 'student_id'],
    ['student_attendances', 'student_id'],
  ])('murid lain tidak dapat membaca %s milik murid QA; murid QA dapat', async (table, column) => {
    const own = await countRows(muridQa, table, column, fx.studentId);
    const other = await countRows(muridSeed, table, column, fx.studentId);
    expect(other.n).toBe(0);
    if (table !== 'student_attendances') expect(own.n).toBeGreaterThan(0);
  });

  it('murid lain tidak dapat mengunduh berkas tugas murid QA', async () => {
    // Seed tidak menyimpan berkas di storage, jadi unggah berkas sementara di jalur tugas murid QA
    // (pola uploadLmsFile) agar penolakan benar-benar diuji, bukan karena berkasnya tidak ada.
    expect(fx.submission).not.toBeNull();
    const filePath = `submissions/${fx.submission!.assignment_id}/${fx.studentId}/qa-it-${Date.now()}.pdf`;
    const up = await service.storage.from('lms-files').upload(filePath, new Blob(['%PDF-1.4 qa'], { type: 'application/pdf' }));
    expect(up.error).toBeNull();
    try {
      const { error } = await muridSeed.storage.from('lms-files').download(filePath);
      expect(error).not.toBeNull();
    } finally {
      await service.storage.from('lms-files').remove([filePath]);
    }
  });

  it('murid tidak dapat menaikkan role-nya sendiri', async () => {
    const { data: me } = await muridQa.auth.getUser();
    await muridQa.from('profiles').update({ role: 'super_admin' }).eq('id', me.user!.id);
    const { data } = await service.from('profiles').select('role').eq('id', me.user!.id).single();
    expect(data?.role).toBe('murid');
  });
});

describe('Wali lain (IDOR tagihan, bukti, kuitansi)', () => {
  it('wali lain tidak dapat membaca tagihan & kuitansi milik anak wali QA; wali QA dapat', async () => {
    expect(fx.paidInvoiceId).toBeDefined();
    const id = fx.paidInvoiceId!;
    expect((await countRows(waliQa, 'payment_invoices', 'id', id)).n).toBe(1);
    expect((await countRows(waliSeed, 'payment_invoices', 'id', id)).n).toBe(0);
    const { data: ownReceipt } = await waliQa.from('payment_receipts').select('id').eq('invoice_id', id);
    const { data: otherReceipt } = await waliSeed.from('payment_receipts').select('id').eq('invoice_id', id);
    expect(ownReceipt?.length ?? 0).toBeGreaterThan(0);
    expect(otherReceipt ?? []).toHaveLength(0);
  });

  it('wali lain tidak dapat membaca/mengunduh bukti transfer wali QA', async () => {
    expect(fx.proof).not.toBeNull();
    expect((await countRows(waliSeed, 'payment_proofs', 'id', fx.proof!.id)).n).toBe(0);
    expect((await waliSeed.storage.from('payment-files').download(fx.proof!.file_path)).error).not.toBeNull();
  });

  it('wali lain tidak dapat membaca data pokok & hafalan anak wali QA', async () => {
    expect((await countRows(waliSeed, 'students', 'id', fx.studentId)).n).toBe(0);
    expect((await countRows(waliSeed, 'tahfidz_records', 'student_id', fx.studentId)).n).toBe(0);
    expect((await countRows(waliQa, 'tahfidz_records', 'student_id', fx.studentId)).n).toBeGreaterThan(0);
  });
});

describe('Pelunasan hanya lewat verifikasi', () => {
  it('admin tidak dapat mengubah status tagihan menjadi paid lewat API', async () => {
    const { data: unpaid } = await service.from('payment_invoices').select('id').eq('status', 'unpaid').limit(1).single();
    const { error } = await admin.from('payment_invoices').update({ status: 'paid' }).eq('id', unpaid!.id);
    expect(error?.message).toMatch(/verifikasi pembayaran/i);
  });

  it('admin tidak dapat membatalkan status paid lewat API', async () => {
    const { error } = await admin.from('payment_invoices').update({ status: 'unpaid' }).eq('id', fx.paidInvoiceId!);
    expect(error).not.toBeNull();
  });

  it('fungsi internal _settle_invoice tidak dapat dipanggil klien', async () => {
    const { error } = await admin.rpc('_settle_invoice', {
      p_invoice_id: fx.paidInvoiceId, p_provider: 'cash', p_payer_bank: null, p_payer_name: null, p_payload: {},
    });
    expect(error?.message).toMatch(/permission denied/i);
  });

  it('wali tidak dapat menulis transaksi atau mencatat tunai', async () => {
    const tx = await waliQa.from('payment_transactions').insert({
      invoice_id: fx.paidInvoiceId, order_id: `QA-HACK-${Date.now()}`, gross_amount: 1000, status: 'paid', provider: 'manual_transfer',
    });
    expect(tx.error).not.toBeNull();
    const cash = await waliQa.rpc('record_cash_payment', { p_invoice_id: fx.paidInvoiceId, p_notes: 'hack' });
    expect(cash.error).not.toBeNull();
  });
});

describe('Guru tanpa penugasan', () => {
  it('guru Siti tidak dapat menambah materi di penugasan guru lain', async () => {
    expect(fx.material).not.toBeNull();
    const m = fx.material!;
    const { data: siti } = await guruSiti.auth.getUser();
    const { data: sitiTeacher } = await service.from('teachers').select('id').eq('profile_id', siti.user!.id).single();
    const { error } = await guruSiti.from('materials').insert({
      title: 'QA-XT hack', subject_id: m.subject_id, classroom_id: m.classroom_id, semester_id: m.semester_id, teacher_id: sitiTeacher!.id,
    });
    expect(error?.message).toMatch(/row-level security/i);
    await service.from('materials').delete().eq('title', 'QA-XT hack');
  });

  it('guru Siti tidak dapat mengubah atau menghapus materi guru lain', async () => {
    const m = fx.material!;
    const upd = await guruSiti.from('materials').update({ title: 'hacked' }).eq('id', m.id).select('id');
    const del = await guruSiti.from('materials').delete().eq('id', m.id).select('id');
    expect(upd.data ?? []).toHaveLength(0);
    expect(del.data ?? []).toHaveLength(0);
  });
});

describe('Perizinan guru (teacher_leave_requests, migrasi 014 & 016)', () => {
  // Tanggal jauh di depan agar tidak beririsan dengan pengajuan nyata.
  const RANGE = { start_date: '2099-01-05', end_date: '2099-01-06' };
  let azzam: SupabaseClient;
  let leaveId: string;

  beforeAll(async () => {
    azzam = await signIn('guruAzzam');
    const { data: siti } = await guruSiti.auth.getUser();
    const { data: sitiTeacher } = await service.from('teachers').select('id').eq('profile_id', siti.user!.id).single();
    const { data, error } = await azzam
      .from('teacher_leave_requests')
      .insert({
        category: 'izin', reason: 'QA-IT perizinan', ...RANGE, time_zone: 'WIB',
        substitute_teacher_id: sitiTeacher!.id, attachment_path: 'qa-it/bukti.pdf',
      })
      .select('id, status')
      .single();
    if (error || !data) throw new Error(`Gagal membuat pengajuan uji: ${error?.message}`);
    expect(data.status).toBe('pending');
    leaveId = data.id;
  });

  afterAll(async () => {
    await service.from('teacher_leave_requests').delete().eq('reason', 'QA-IT perizinan');
  });

  it('guru lain tanpa perizinan.setujui tidak dapat membaca pengajuan; pemilik dapat', async () => {
    expect((await countRows(azzam, 'teacher_leave_requests', 'id', leaveId)).n).toBe(1);
    expect((await countRows(guruSiti, 'teacher_leave_requests', 'id', leaveId)).n).toBe(0);
  });

  it('guru lain tidak dapat menyetujui atau membatalkan pengajuan orang lain', async () => {
    const approve = await guruSiti.from('teacher_leave_requests').update({ status: 'approved' }).eq('id', leaveId).select('id');
    const cancel = await guruSiti.from('teacher_leave_requests').update({ status: 'cancelled' }).eq('id', leaveId).select('id');
    expect(approve.data ?? []).toHaveLength(0);
    expect(cancel.data ?? []).toHaveLength(0);
  });

  it('pemilik tidak dapat menyetujui pengajuannya sendiri', async () => {
    const { error } = await azzam.from('teacher_leave_requests').update({ status: 'approved' }).eq('id', leaveId);
    expect(error).not.toBeNull();
  });

  it('pengajuan kedua yang tanggalnya beririsan ditolak (migrasi 016)', async () => {
    const { data: row } = await service.from('teacher_leave_requests').select('substitute_teacher_id').eq('id', leaveId).single();
    const { error } = await azzam.from('teacher_leave_requests').insert({
      category: 'sakit', reason: 'QA-IT perizinan', start_date: RANGE.end_date, end_date: RANGE.end_date, time_zone: 'WIB',
      substitute_teacher_id: row!.substitute_teacher_id, attachment_path: 'qa-it/bukti2.pdf',
    });
    expect(error?.message).toMatch(/rentang tanggal/i);
  });
});

describe('Berita sekolah (news_posts, migrasi 049)', () => {
  const stamp = Date.now();
  const guruSlug = `qa-it-berita-guru-${stamp}`;
  const adminDraftSlug = `qa-it-berita-admin-draft-${stamp}`;
  let sitiId: string;
  let adminId: string;
  let guruPostId: string;
  let adminDraftId: string;

  beforeAll(async () => {
    const [{ data: sitiUser }, { data: adminUser }] = await Promise.all([
      guruSiti.auth.getUser(),
      admin.auth.getUser(),
    ]);
    sitiId = sitiUser.user!.id;
    adminId = adminUser.user!.id;

    const { data: adminPost, error } = await admin
      .from('news_posts')
      .insert({
        title: 'QA-IT Draf Admin',
        slug: adminDraftSlug,
        content: 'Isi draf berita admin untuk pengujian RLS.',
        status: 'draft',
        author_id: adminId,
      })
      .select('id')
      .single();
    if (error || !adminPost) throw new Error(`Gagal membuat draf berita admin: ${error?.message}`);
    adminDraftId = adminPost.id;
  });

  afterAll(async () => {
    await service.from('news_posts').delete().like('slug', 'qa-it-berita-%');
  });

  it('guru dapat membuat draf, menerbitkan, membaca, dan menghapus berita miliknya sendiri', async () => {
    const created = await guruSiti
      .from('news_posts')
      .insert({
        title: 'QA-IT Berita Guru',
        slug: guruSlug,
        content: 'Isi berita yang ditulis dan diterbitkan oleh guru.',
        status: 'draft',
        author_id: sitiId,
      })
      .select('id')
      .single();
    expect(created.error).toBeNull();
    guruPostId = created.data!.id;

    const published = await guruSiti
      .from('news_posts')
      .update({ status: 'published', published_at: new Date().toISOString() })
      .eq('id', guruPostId)
      .select('id, status')
      .single();
    expect(published.error).toBeNull();
    expect(published.data?.status).toBe('published');

    // Kontrol anon: berita terbit bisa dibaca tanpa error fungsi is_teacher()
    const anonPub = await anon.from('news_posts').select('id').eq('id', guruPostId);
    expect(anonPub.error).toBeNull();
    expect(anonPub.data ?? []).toHaveLength(1);

    const ownRead = await guruSiti.from('news_posts').select('id').eq('id', guruPostId);
    expect(ownRead.error).toBeNull();
    expect(ownRead.data ?? []).toHaveLength(1);

    const del = await guruSiti.from('news_posts').delete().eq('id', guruPostId).select('id');
    expect(del.error).toBeNull();
    expect(del.data ?? []).toHaveLength(1);
  });

  it('guru tidak dapat memalsukan author_id saat menambah berita', async () => {
    const { error } = await guruSiti.from('news_posts').insert({
      title: 'QA-IT Spoof Author',
      slug: `qa-it-berita-spoof-${stamp}`,
      content: 'Percobaan memalsukan penulis berita lain.',
      status: 'draft',
      author_id: adminId,
    });
    expect(error?.message).toMatch(/row-level security/i);
  });

  it('guru dapat membaca draf penulis lain, namun tidak dapat mengubah atau menghapusnya', async () => {
    const read = await guruSiti.from('news_posts').select('id').eq('id', adminDraftId);
    expect(read.error).toBeNull();
    expect(read.data ?? []).toHaveLength(1);

    const upd = await guruSiti.from('news_posts').update({ title: 'Hacked' }).eq('id', adminDraftId).select('id');
    const del = await guruSiti.from('news_posts').delete().eq('id', adminDraftId).select('id');
    expect(upd.data ?? []).toHaveLength(0);
    expect(del.data ?? []).toHaveLength(0);
  });

  it('admin dapat mengubah dan menghapus berita buatan guru', async () => {
    const slug = `qa-it-berita-guru-admin-${stamp}`;
    const created = await guruSiti
      .from('news_posts')
      .insert({
        title: 'QA-IT Berita Guru untuk Admin',
        slug,
        content: 'Artikel guru yang kemudian dikelola oleh admin.',
        status: 'draft',
        author_id: sitiId,
      })
      .select('id')
      .single();
    expect(created.error).toBeNull();
    const postId = created.data!.id;

    const upd = await admin.from('news_posts').update({ title: 'QA-IT Diedit Admin' }).eq('id', postId).select('id');
    expect(upd.error).toBeNull();
    expect(upd.data ?? []).toHaveLength(1);

    const del = await admin.from('news_posts').delete().eq('id', postId).select('id');
    expect(del.error).toBeNull();
    expect(del.data ?? []).toHaveLength(1);
  });

  it('anon tidak dapat membaca draf berita', async () => {
    const res = await anon.from('news_posts').select('id').eq('id', adminDraftId);
    expect(res.error).toBeNull();
    expect(res.data ?? []).toHaveLength(0);
  });

  it('murid dan wali murid tidak dapat membaca draf maupun menambah berita', async () => {
    expect((await countRows(muridQa, 'news_posts', 'id', adminDraftId)).n).toBe(0);
    expect((await countRows(waliQa, 'news_posts', 'id', adminDraftId)).n).toBe(0);

    const muridIns = await muridQa.from('news_posts').insert({
      title: 'QA-IT Murid Hack',
      slug: `qa-it-berita-murid-${stamp}`,
      content: 'Murid seharusnya tidak boleh membuat berita.',
      status: 'published',
      author_id: (await muridQa.auth.getUser()).data.user!.id,
    });
    const waliIns = await waliQa.from('news_posts').insert({
      title: 'QA-IT Wali Hack',
      slug: `qa-it-berita-wali-${stamp}`,
      content: 'Wali seharusnya tidak boleh membuat berita.',
      status: 'published',
      author_id: (await waliQa.auth.getUser()).data.user!.id,
    });
    expect(muridIns.error).not.toBeNull();
    expect(waliIns.error).not.toBeNull();
  });
});

describe('Hardening audit 2026-12-29 (tabungan, prestasi, pelanggaran, koreksi absen, personal data, RPC)', () => {
  const VIOLATION_DATE = '2026-12-22'; // Selasa lalu
  const SAVING_DATE = '2026-12-21'; // Senin lalu (hindari bentrok dengan tabungan uji lain)
  const CORRECTION_DATE = '2026-12-22'; // Selasa lalu
  let tempGuru: TempUser;
  let tempPrincipal: TempUser;
  let qaViolationId: string;
  let qaAchievementId: string;
  let qaClassroomId: string | undefined;
  let qaSavingId: string | undefined;
  let principalTeacherId: string | undefined;
  let principalPositionLinkId: string | undefined;
  let principalCorrectionId: string | undefined;
  let unpaidInvoiceId: string | undefined;
  let unpaidInvoiceAmount: number | undefined;

  beforeAll(async () => {
    [tempGuru, tempPrincipal] = await Promise.all([
      createTempUser('guru'),
      createTempUser('guru'),
    ]);

    const { data: sitiUser } = await guruSiti.auth.getUser();
    const { data: classRow } = await service
      .from('class_students')
      .select('classroom_id')
      .eq('student_id', fx.studentId)
      .eq('status', 'active')
      .is('left_at', null)
      .limit(1)
      .maybeSingle();
    qaClassroomId = classRow?.classroom_id as string | undefined;

    if (qaClassroomId) {
      const { data: sav } = await service
        .from('student_savings')
        .insert({
          student_id: fx.studentId,
          classroom_id: qaClassroomId,
          type: 'deposit',
          amount: 5000,
          saving_date: SAVING_DATE,
          recorded_by: sitiUser.user!.id,
          notes: 'QA-IT tabungan',
        })
        .select('id')
        .single();
      qaSavingId = sav?.id as string | undefined;
    }

    const { data: viol, error: vErr } = await service
      .from('student_violations')
      .insert({
        student_id: fx.studentId,
        student_name: 'QA Murid',
        class_name: 'QA',
        category: 'ringan',
        points: 5,
        occurred_on: VIOLATION_DATE,
        description: 'QA-IT pelanggaran',
        recorded_by: sitiUser.user!.id,
      })
      .select('id')
      .single();
    if (vErr || !viol) throw new Error(`Gagal membuat pelanggaran uji: ${vErr?.message}`);
    qaViolationId = viol.id;

    const { data: ach, error: aErr } = await service
      .from('student_achievements')
      .insert({
        student_id: fx.studentId,
        student_name: 'QA Murid',
        class_name: 'QA',
        title: 'QA-IT prestasi',
        level: 'sekolah',
        achieved_on: VIOLATION_DATE,
        recorded_by: sitiUser.user!.id,
      })
      .select('id')
      .single();
    if (aErr || !ach) throw new Error(`Gagal membuat prestasi uji: ${aErr?.message}`);
    qaAchievementId = ach.id;

    // Siapkan temp guru berjabatan kepala_sekolah (memegang presensi.kelola) untuk uji anti self-approval.
    const [{ data: pTeacher }, { data: kpPos }] = await Promise.all([
      service.from('teachers').select('id').eq('profile_id', tempPrincipal.id).single(),
      service.from('positions').select('id').eq('code', 'kepala_sekolah').single(),
    ]);
    principalTeacherId = pTeacher?.id as string | undefined;
    if (principalTeacherId && kpPos?.id) {
      const { data: posLink } = await service
        .from('teacher_positions')
        .insert({ teacher_id: principalTeacherId, position_id: kpPos.id, is_active: true })
        .select('id')
        .single();
      principalPositionLinkId = posLink?.id as string | undefined;

      const { data: att, error: attErr } = await service.from('teacher_attendances').insert({
        teacher_id: principalTeacherId,
        attendance_date: CORRECTION_DATE,
        session: 'check_in',
        recorded_at: `${CORRECTION_DATE}T00:15:00.000Z`,
        status: 'late',
        recorded_by: tempPrincipal.id,
      }).select('id').single();
      if (attErr || !att) throw new Error(`Gagal membuat presensi uji: ${attErr?.message}`);
      // enforce_teacher_attendance_integrity() menimpa tanggal/jam ke sekarang saat INSERT;
      // admin (lolos is_admin_or_super) menyesuaikannya ke tanggal uji hari kerja berstatus late.
      const { error: attUpdErr } = await admin
        .from('teacher_attendances')
        .update({
          attendance_date: CORRECTION_DATE,
          recorded_at: `${CORRECTION_DATE}T00:15:00.000Z`,
          status: 'late',
        })
        .eq('id', att.id);
      if (attUpdErr) throw new Error(`Gagal menyesuaikan presensi uji: ${attUpdErr.message}`);

      // Ajukan sebagai tempPrincipal (atau admin) agar trigger memvalidasi snapshot jam awal.
      const { data: corr, error: corrErr } = await tempPrincipal.client
        .from('teacher_attendance_corrections')
        .insert({
          teacher_id: principalTeacherId,
          attendance_date: CORRECTION_DATE,
          requested_check_in: '06:55:00',
          reason: 'QA-IT koreksi mandiri',
        })
        .select('id')
        .single();
      if (corrErr || !corr) throw new Error(`Gagal membuat koreksi uji: ${corrErr?.message}`);
      principalCorrectionId = corr.id;
    }

    // Tagihan unpaid milik muridQa untuk uji path guard submit_payment_proof
    const { data: unpaid } = await service
      .from('payment_invoices')
      .select('id, amount')
      .eq('student_id', fx.studentId)
      .eq('status', 'unpaid')
      .limit(1)
      .maybeSingle();
    unpaidInvoiceId = unpaid?.id as string | undefined;
    unpaidInvoiceAmount = unpaid?.amount !== undefined ? Number(unpaid.amount) : undefined;
  });

  afterAll(async () => {
    if (qaSavingId) await service.from('student_savings').delete().eq('id', qaSavingId);
    if (qaViolationId) await service.from('student_violations').delete().eq('id', qaViolationId);
    if (qaAchievementId) await service.from('student_achievements').delete().eq('id', qaAchievementId);
    if (principalCorrectionId) await service.from('teacher_attendance_corrections').delete().eq('id', principalCorrectionId);
    if (principalTeacherId) {
      await service.from('teacher_attendances').delete().eq('teacher_id', principalTeacherId);
    }
    if (principalPositionLinkId) await service.from('teacher_positions').delete().eq('id', principalPositionLinkId);
    await removeTempUsers([tempGuru, tempPrincipal]);
  });

  it('anon tidak dapat memanggil RPC public.is_admin_or_super()', async () => {
    const { error } = await anon.rpc('is_admin_or_super');
    expect(error?.message).toMatch(/permission denied/i);
  });

  it('anon dapat membaca katalog marketplace & gelombang SPMB aktif tanpa error fungsi is_admin_or_super', async () => {
    const [mp, aw] = await Promise.all([
      anon.from('marketplace_products').select('id').limit(5),
      anon.from('admission_waves').select('id').limit(5),
    ]);
    expect(mp.error).toBeNull();
    expect(aw.error).toBeNull();
  });

  it('anon tidak dapat membaca transaksi kasir koperasi', async () => {
    const [sales, items] = await Promise.all([
      anon.from('cooperative_sales').select('id').limit(1),
      anon.from('cooperative_sale_items').select('id').limit(1),
    ]);
    expect(sales.error).not.toBeNull();
    expect(items.error).not.toBeNull();
  });

  it('tabungan: wali lain tidak dapat membaca tabungan anak wali QA; guru bukan wali kelas tidak dapat menulis', async () => {
    if (qaSavingId) {
      expect((await countRows(waliQa, 'student_savings', 'id', qaSavingId)).n).toBe(1);
      expect((await countRows(waliSeed, 'student_savings', 'id', qaSavingId)).n).toBe(0);
    }
    if (qaClassroomId) {
      const { error } = await tempGuru.client.from('student_savings').insert({
        student_id: fx.studentId,
        classroom_id: qaClassroomId,
        type: 'deposit',
        amount: 1000,
        saving_date: '2026-12-23',
        notes: 'QA-IT unauthorized',
      });
      expect(error).not.toBeNull();
    }
  });

  it('pelanggaran & prestasi: murid/wali lain tidak bisa baca pelanggaran; guru lain tidak bisa ubah/hapus', async () => {
    expect((await countRows(muridQa, 'student_violations', 'id', qaViolationId)).n).toBe(1);
    expect((await countRows(waliQa, 'student_violations', 'id', qaViolationId)).n).toBe(1);
    expect((await countRows(muridSeed, 'student_violations', 'id', qaViolationId)).n).toBe(0);
    expect((await countRows(waliSeed, 'student_violations', 'id', qaViolationId)).n).toBe(0);

    const vUpd = await tempGuru.client.from('student_violations').update({ description: 'hack' }).eq('id', qaViolationId).select('id');
    const vDel = await tempGuru.client.from('student_violations').delete().eq('id', qaViolationId).select('id');
    expect(vUpd.data ?? []).toHaveLength(0);
    expect(vDel.data ?? []).toHaveLength(0);

    const aUpd = await tempGuru.client.from('student_achievements').update({ title: 'hack' }).eq('id', qaAchievementId).select('id');
    const aDel = await tempGuru.client.from('student_achievements').delete().eq('id', qaAchievementId).select('id');
    expect(aUpd.data ?? []).toHaveLength(0);
    expect(aDel.data ?? []).toHaveLength(0);
  });

  it('koreksi absen: guru lain tidak dapat membaca; pemegang presensi.kelola tidak dapat menyetujui koreksi sendiri', async () => {
    expect(principalCorrectionId).toBeDefined();
    expect((await countRows(tempGuru.client, 'teacher_attendance_corrections', 'id', principalCorrectionId!)).n).toBe(0);

    const { error } = await tempPrincipal.client
      .from('teacher_attendance_corrections')
      .update({ status: 'approved', review_note: 'self-approve attempt' })
      .eq('id', principalCorrectionId!);
    expect(error?.message).toMatch(/milik sendiri/i);
  });

  it('*_personal_data: akun lain tidak dapat membaca biodata sensitif orang lain', async () => {
    const [{ data: sp }, { data: tp }, { data: pp }] = await Promise.all([
      service.from('student_personal_data').select('student_id').eq('student_id', fx.studentId).limit(1).maybeSingle(),
      service.from('teacher_personal_data').select('teacher_id').limit(1).maybeSingle(),
      service.from('parent_personal_data').select('parent_id').limit(1).maybeSingle(),
    ]);
    if (sp) {
      const { data } = await muridSeed.from('student_personal_data').select('student_id').eq('student_id', sp.student_id);
      const { data: wData } = await waliSeed.from('student_personal_data').select('student_id').eq('student_id', sp.student_id);
      const { data: gData } = await tempGuru.client.from('student_personal_data').select('student_id').eq('student_id', sp.student_id);
      expect(data ?? []).toHaveLength(0);
      expect(wData ?? []).toHaveLength(0);
      expect(gData ?? []).toHaveLength(0);
    }
    if (tp) {
      const { data } = await tempGuru.client.from('teacher_personal_data').select('teacher_id').eq('teacher_id', tp.teacher_id);
      expect(data ?? []).toHaveLength(0);
    }
    if (pp) {
      const { data } = await waliSeed.from('parent_personal_data').select('parent_id').eq('parent_id', pp.parent_id);
      expect(data ?? []).toHaveLength(0);
    }
  });

  it('submit_payment_proof menolak path di luar folder invoice dan traversal', async () => {
    if (!unpaidInvoiceId || unpaidInvoiceAmount === undefined) return;
    const today = new Date().toISOString().slice(0, 10);
    const bad1 = await waliQa.rpc('submit_payment_proof', {
      p_invoice_id: unpaidInvoiceId,
      p_file_path: '00000000-0000-0000-0000-000000000000/fake.pdf',
      p_amount: unpaidInvoiceAmount,
      p_transfer_date: today,
      p_sender_name: 'QA Test',
      p_sender_bank: 'BSI',
      p_notes: '',
    });
    expect(bad1.error?.message).toMatch(/Path berkas bukti pembayaran tidak valid/i);

    const bad2 = await waliQa.rpc('submit_payment_proof', {
      p_invoice_id: unpaidInvoiceId,
      p_file_path: `${unpaidInvoiceId}/../secret.pdf`,
      p_amount: unpaidInvoiceAmount,
      p_transfer_date: today,
      p_sender_name: 'QA Test',
      p_sender_bank: 'BSI',
      p_notes: '',
    });
    expect(bad2.error?.message).toMatch(/Path berkas bukti pembayaran tidak valid/i);
  });
});

describe('Sarana Prasarana (school_facilities RLS)', () => {
  it('anon, murid, wali, dan guru tidak dapat membaca maupun menulis school_facilities; admin dapat CRUD', async () => {
    const payload = {
      name: `QA Ruang Uji ${Date.now()}`,
      category: 'ruang_kelas',
      condition: 'baik',
      area_m2: 64,
      capacity: '32 siswa',
      location: 'Lantai 1',
      description: 'Data uji isolasi RLS',
    };

    const created = await admin
      .from('school_facilities')
      .insert(payload)
      .select('id, name')
      .single();
    expect(created.error).toBeNull();
    const id = created.data!.id;

    try {
      for (const client of [anon, muridQa, waliQa, guruSiti]) {
        const readRes = await client.from('school_facilities').select('id').eq('id', id);
        expect(readRes.data ?? []).toHaveLength(0);

        const insRes = await client.from('school_facilities').insert(payload).select('id');
        expect(insRes.error).not.toBeNull();

        const updRes = await client
          .from('school_facilities')
          .update({ name: 'Diubah Ilegal' })
          .eq('id', id)
          .select('id');
        expect(updRes.data ?? []).toHaveLength(0);

        const delRes = await client
          .from('school_facilities')
          .delete()
          .eq('id', id)
          .select('id');
        expect(delRes.data ?? []).toHaveLength(0);
      }

      const adminRead = await admin.from('school_facilities').select('id, name').eq('id', id);
      expect(adminRead.data).toHaveLength(1);

      const adminUpd = await admin
        .from('school_facilities')
        .update({ condition: 'rusak_ringan' })
        .eq('id', id)
        .select('id, condition')
        .single();
      expect(adminUpd.error).toBeNull();
      expect(adminUpd.data?.condition).toBe('rusak_ringan');

      const adminDel = await admin
        .from('school_facilities')
        .delete()
        .eq('id', id)
        .select('id');
      expect(adminDel.error).toBeNull();
      expect(adminDel.data).toHaveLength(1);
    } finally {
      await service.from('school_facilities').delete().eq('id', id);
    }
  });

  it('trigger relasi menjaga kategori ruang_kelas dan menyinkronkan nama ruang ke schedules', async () => {
    const { data: classroom } = await service
      .from('classrooms')
      .select('id, facility_id')
      .limit(1)
      .maybeSingle();
    const { data: schedule } = await service
      .from('schedules')
      .select('id, facility_id, room')
      .is('facility_id', null)
      .is('room', null)
      .limit(1)
      .maybeSingle();
    if (!classroom || !schedule) return;

    const { data: toilet, error: toiletErr } = await admin
      .from('school_facilities')
      .insert({ name: `QA Toilet ${Date.now()}`, category: 'toilet', condition: 'baik' })
      .select('id')
      .single();
    expect(toiletErr).toBeNull();

    const { data: room, error: roomErr } = await admin
      .from('school_facilities')
      .insert({ name: `QA Kelas ${Date.now()}`, category: 'ruang_kelas', condition: 'baik' })
      .select('id, name')
      .single();
    expect(roomErr).toBeNull();

    try {
      const badClass = await admin
        .from('classrooms')
        .update({ facility_id: toilet!.id })
        .eq('id', classroom.id);
      expect(badClass.error?.message).toMatch(/Ruang Kelas/i);

      const badSched = await admin
        .from('schedules')
        .update({ facility_id: toilet!.id })
        .eq('id', schedule.id);
      expect(badSched.error?.message).toMatch(/Ruang Kelas/i);

      const linkSched = await admin
        .from('schedules')
        .update({ facility_id: room!.id })
        .eq('id', schedule.id)
        .select('id, room, facility_id')
        .single();
      expect(linkSched.error).toBeNull();
      expect(linkSched.data?.room).toBe(room!.name);

      const renamed = `${room!.name} Renovasi`;
      const renRes = await admin
        .from('school_facilities')
        .update({ name: renamed })
        .eq('id', room!.id);
      expect(renRes.error).toBeNull();

      const afterRename = await service
        .from('schedules')
        .select('room')
        .eq('id', schedule.id)
        .single();
      expect(afterRename.data?.room).toBe(renamed);

      const badCat = await admin
        .from('school_facilities')
        .update({ category: 'gudang' })
        .eq('id', room!.id);
      expect(badCat.error?.message).toMatch(/Kategori tidak dapat diubah/i);
    } finally {
      await service
        .from('schedules')
        .update({ facility_id: schedule.facility_id, room: schedule.room })
        .eq('id', schedule.id);
      await service
        .from('classrooms')
        .update({ facility_id: classroom.facility_id })
        .eq('id', classroom.id);
      await service.from('school_facilities').delete().in('id', [toilet!.id, room!.id]);
    }
  });
});

describe('SOP Sekolah (school_sops RLS)', () => {
  it('anon, murid, wali, dan guru biasa tidak dapat membaca maupun menulis school_sops; admin dapat CRUD & trigger menolak path traversal', async () => {
    const code = `SOP-QA-${Date.now().toString().slice(-6)}`;
    const payload = {
      code,
      title: 'QA SOP Uji Keamanan',
      category: 'kepemimpinan',
      content: '1. Langkah uji isolasi RLS.\n2. Verifikasi hasil.',
      version: '1.0',
      effective_date: '2026-07-13',
      status: 'active',
    };

    const created = await admin
      .from('school_sops')
      .insert(payload)
      .select('id, code')
      .single();
    expect(created.error).toBeNull();
    const id = created.data!.id;

    try {
      for (const client of [anon, muridQa, waliQa, guruSiti]) {
        const readRes = await client.from('school_sops').select('id').eq('id', id);
        expect(readRes.data ?? []).toHaveLength(0);

        const insRes = await client.from('school_sops').insert({ ...payload, code: `${code}-X` }).select('id');
        expect(insRes.error).not.toBeNull();

        const updRes = await client.from('school_sops').update({ title: 'Diubah Ilegal' }).eq('id', id).select('id');
        expect(updRes.data ?? []).toHaveLength(0);

        const delRes = await client.from('school_sops').delete().eq('id', id).select('id');
        expect(delRes.data ?? []).toHaveLength(0);
      }

      const badPath = await admin
        .from('school_sops')
        .update({ attachment_path: `${id}/../secret.pdf` })
        .eq('id', id);
      expect(badPath.error).not.toBeNull();

      const adminRead = await admin.from('school_sops').select('id, code').eq('id', id);
      expect(adminRead.data).toHaveLength(1);

      const adminDel = await admin.from('school_sops').delete().eq('id', id).select('id');
      expect(adminDel.error).toBeNull();
      expect(adminDel.data).toHaveLength(1);
    } finally {
      await service.from('school_sops').delete().eq('id', id);
    }
  });
});

describe('Inventaris Barang (school_inventory_items RLS)', () => {
  it('anon, murid, wali, dan guru tidak dapat membaca maupun menulis; admin dapat CRUD & rename fasilitas sinkron ke location', async () => {
    const code = `INV-QA-${Date.now().toString().slice(-6)}`;
    const { data: fac, error: facErr } = await admin
      .from('school_facilities')
      .insert({ name: `QA Gudang ${Date.now()}`, category: 'gudang', condition: 'baik' })
      .select('id, name')
      .single();
    expect(facErr).toBeNull();

    const payload = {
      item_code: code,
      name: 'QA Meja Uji',
      category: 'mebel',
      quantity: 5,
      unit: 'unit',
      condition: 'baik',
      unit_price: 250000,
      funding_source: 'bos',
      facility_id: fac!.id,
    };

    const created = await admin
      .from('school_inventory_items')
      .insert(payload)
      .select('id, location')
      .single();
    expect(created.error).toBeNull();
    expect(created.data?.location).toBe(fac!.name);
    const id = created.data!.id;

    try {
      for (const client of [anon, muridQa, waliQa, guruSiti]) {
        const readRes = await client.from('school_inventory_items').select('id').eq('id', id);
        expect(readRes.data ?? []).toHaveLength(0);

        const insRes = await client
          .from('school_inventory_items')
          .insert({ ...payload, item_code: `${code}-X` })
          .select('id');
        expect(insRes.error).not.toBeNull();

        const updRes = await client
          .from('school_inventory_items')
          .update({ name: 'Diubah Ilegal' })
          .eq('id', id)
          .select('id');
        expect(updRes.data ?? []).toHaveLength(0);

        const delRes = await client
          .from('school_inventory_items')
          .delete()
          .eq('id', id)
          .select('id');
        expect(delRes.data ?? []).toHaveLength(0);
      }

      const newFacName = `${fac!.name} Baru`;
      await admin.from('school_facilities').update({ name: newFacName }).eq('id', fac!.id);
      const synced = await service
        .from('school_inventory_items')
        .select('location')
        .eq('id', id)
        .single();
      expect(synced.data?.location).toBe(newFacName);

      const adminDel = await admin
        .from('school_inventory_items')
        .delete()
        .eq('id', id)
        .select('id');
      expect(adminDel.error).toBeNull();
      expect(adminDel.data).toHaveLength(1);
    } finally {
      await service.from('school_inventory_items').delete().eq('id', id);
      await service.from('school_facilities').delete().eq('id', fac!.id);
    }
  });
});

describe('Ekstrakurikuler & Kehadiran RLS', () => {
  it('anon hanya membaca ekskul aktif+publik; murid/wali/guru tidak bisa mengubah ekskul; admin dapat CRUD', async () => {
    const slug = `qa-ekskul-${Date.now()}`;
    const { data: hidden, error: hidErr } = await admin
      .from('extracurriculars')
      .insert({
        slug,
        name: 'QA Ekskul Tersembunyi',
        category: 'Lainnya',
        icon_key: 'sparkles',
        schedule_text: 'Sabtu, 09.00 WIB',
        target_grades: 'Kelas 4',
        description: 'Kegiatan uji isolasi RLS ekstrakurikuler.',
        is_active: true,
        show_on_public: false,
      })
      .select('id')
      .single();
    expect(hidErr).toBeNull();
    const exId = hidden!.id;

    try {
      const anonRead = await anon.from('extracurriculars').select('id').eq('id', exId);
      expect(anonRead.data ?? []).toHaveLength(0);

      for (const client of [anon, muridQa, waliQa, guruSiti]) {
        const upd = await client
          .from('extracurriculars')
          .update({ name: 'Diubah Ilegal' })
          .eq('id', exId)
          .select('id');
        expect(upd.data ?? []).toHaveLength(0);
      }
    } finally {
      await service.from('extracurriculars').delete().eq('id', exId);
    }
  });
});

describe('Jadwal Piket Guru & Siswa RLS', () => {
  it('teacher_duty_schedules: anon/murid/wali ditolak baca+tulis; guru hanya baca; admin CRUD', async () => {
    const [{ data: activeYear }, { data: teacher }] = await Promise.all([
      service.from('academic_years').select('id').eq('is_active', true).limit(1).single(),
      service.from('teachers').select('id').eq('is_active', true).limit(1).single(),
    ]);
    if (!activeYear || !teacher) return;

    await service
      .from('teacher_duty_schedules')
      .delete()
      .eq('academic_year_id', activeYear.id)
      .eq('day_of_week', 7)
      .eq('teacher_id', teacher.id);

    const { data: created, error: cErr } = await admin
      .from('teacher_duty_schedules')
      .insert({
        academic_year_id: activeYear.id,
        day_of_week: 7,
        teacher_id: teacher.id,
        shift: 'pagi',
        role_label: 'QA Piket',
      })
      .select('id')
      .single();
    expect(cErr).toBeNull();
    const id = created!.id;

    try {
      for (const client of [anon, muridQa, waliQa]) {
        const readRes = await client.from('teacher_duty_schedules').select('id').eq('id', id);
        expect(readRes.data ?? []).toHaveLength(0);
      }

      const guruRead = await guruSiti.from('teacher_duty_schedules').select('id').eq('id', id);
      expect(guruRead.data ?? []).toHaveLength(1);

      for (const client of [anon, muridQa, waliQa, guruSiti]) {
        const upd = await client
          .from('teacher_duty_schedules')
          .update({ role_label: 'Ilegal' })
          .eq('id', id)
          .select('id');
        expect(upd.data ?? []).toHaveLength(0);
        const del = await client
          .from('teacher_duty_schedules')
          .delete()
          .eq('id', id)
          .select('id');
        expect(del.data ?? []).toHaveLength(0);
      }

      const adminDel = await admin
        .from('teacher_duty_schedules')
        .delete()
        .eq('id', id)
        .select('id');
      expect(adminDel.error).toBeNull();
      expect(adminDel.data).toHaveLength(1);
    } finally {
      await service.from('teacher_duty_schedules').delete().eq('id', id);
    }
  });

  it('student_duty_schedules: murid/wali hanya baca kelasnya; guru bukan wali kelas ditolak tulis; admin CRUD', async () => {
    const { data: membership } = await service
      .from('class_students')
      .select('classroom_id, classrooms!inner(academic_year_id, academic_years!inner(is_active))')
      .eq('student_id', fx.studentId)
      .eq('status', 'active')
      .is('left_at', null)
      .eq('classrooms.academic_years.is_active', true)
      .limit(1)
      .maybeSingle();
    if (!membership) return;

    const nonHomeroomGuru = await createTempUser('guru');
    const classroomId = membership.classroom_id;
    const classroomRel = Array.isArray(membership.classrooms)
      ? membership.classrooms[0]
      : membership.classrooms;
    const yearId = (classroomRel as { academic_year_id: string }).academic_year_id;

    let dutyId: string | undefined;
    try {
      await service
        .from('student_duty_schedules')
        .delete()
        .eq('classroom_id', classroomId)
        .eq('day_of_week', 7)
        .eq('student_id', fx.studentId);

      const { data: created, error: cErr } = await admin
        .from('student_duty_schedules')
        .insert({
          academic_year_id: yearId,
          classroom_id: classroomId,
          day_of_week: 7,
          student_id: fx.studentId,
          task_label: 'QA Piket',
        })
        .select('id')
        .single();
      expect(cErr).toBeNull();
      dutyId = created!.id;

      expect((await muridQa.from('student_duty_schedules').select('id').eq('id', dutyId)).data ?? []).toHaveLength(1);
      expect((await waliQa.from('student_duty_schedules').select('id').eq('id', dutyId)).data ?? []).toHaveLength(1);
      expect((await anon.from('student_duty_schedules').select('id').eq('id', dutyId)).data ?? []).toHaveLength(0);

      for (const client of [anon, muridQa, waliQa, nonHomeroomGuru.client]) {
        const upd = await client
          .from('student_duty_schedules')
          .update({ task_label: 'Ilegal' })
          .eq('id', dutyId)
          .select('id');
        expect(upd.data ?? []).toHaveLength(0);
      }

      const adminDel = await admin
        .from('student_duty_schedules')
        .delete()
        .eq('id', dutyId)
        .select('id');
      expect(adminDel.error).toBeNull();
      expect(adminDel.data).toHaveLength(1);
    } finally {
      if (dutyId) await service.from('student_duty_schedules').delete().eq('id', dutyId);
      await removeTempUsers([nonHomeroomGuru]);
    }
  });
});

describe('Manajemen Rapat RLS & Hak Akses', () => {
  it('memisahkan rapat management_only dari guru biasa, mengizinkan rapat.kelola mengelola penuh, dan membatasi update PJ follow up', async () => {
    const { data: kpPos } = await service
      .from('positions')
      .select('id')
      .eq('code', 'kepala_sekolah')
      .single();
    const { data: sitiTeacher } = await service
      .from('teachers')
      .select('id')
      .eq('profile_id', (await guruSiti.auth.getUser()).data.user!.id)
      .single();

    const tempKp = await createTempUser('guru');
    let kpLinkId: string | undefined;
    let publicMeetingId: string | undefined;
    let secretMeetingId: string | undefined;

    try {
      const { data: kpTeacher } = await service
        .from('teachers')
        .select('id')
        .eq('profile_id', tempKp.id)
        .single();
      if (kpTeacher && kpPos) {
        const { data: link } = await service
          .from('teacher_positions')
          .insert({ teacher_id: kpTeacher.id, position_id: kpPos.id, is_active: true })
          .select('id')
          .single();
        kpLinkId = link?.id;
      }

      const { data: pubMeeting, error: pubErr } = await admin
        .from('school_meetings')
        .insert({
          title: 'QA Rapat Guru Umum',
          category: 'rapat_guru',
          visibility: 'all_teachers',
          meeting_date: '2026-12-31',
          start_time: '08:00:00',
          end_time: '10:00:00',
          status: 'scheduled',
        })
        .select('id')
        .single();
      expect(pubErr).toBeNull();
      publicMeetingId = pubMeeting!.id;

      const { data: secMeeting, error: secErr } = await tempKp.client
        .from('school_meetings')
        .insert({
          title: 'QA Rapat Pimpinan',
          category: 'rapat_pimpinan',
          visibility: 'management_only',
          meeting_date: '2026-12-31',
          start_time: '13:00:00',
          end_time: '14:30:00',
          status: 'scheduled',
        })
        .select('id')
        .single();
      expect(secErr).toBeNull();
      secretMeetingId = secMeeting!.id;

      // Anon, murid, dan wali ditolak penuh
      for (const client of [anon, muridQa, waliQa]) {
        expect((await client.from('school_meetings').select('id').eq('id', publicMeetingId)).data ?? []).toHaveLength(0);
        expect((await client.from('school_meetings').select('id').eq('id', secretMeetingId)).data ?? []).toHaveLength(0);
      }

      // Guru biasa hanya membaca rapat all_teachers, tidak membaca management_only
      expect((await guruSiti.from('school_meetings').select('id').eq('id', publicMeetingId)).data ?? []).toHaveLength(1);
      expect((await guruSiti.from('school_meetings').select('id').eq('id', secretMeetingId)).data ?? []).toHaveLength(0);

      // Kepala Sekolah & Admin melihat keduanya
      expect((await tempKp.client.from('school_meetings').select('id').eq('id', secretMeetingId)).data ?? []).toHaveLength(1);
      expect((await admin.from('school_meetings').select('id').eq('id', secretMeetingId)).data ?? []).toHaveLength(1);

      // Guru biasa ditolak menghapus rapat
      expect((await guruSiti.from('school_meetings').delete().eq('id', publicMeetingId).select('id')).data ?? []).toHaveLength(0);

      // Follow up: guru PJ boleh update status miliknya, tapi ditolak mengubah task
      if (sitiTeacher) {
        const { data: fu, error: fuErr } = await admin
          .from('meeting_follow_ups')
          .insert({
            meeting_id: publicMeetingId,
            task: 'QA Tugas Follow Up Awal',
            assignee_teacher_id: sitiTeacher.id,
            assignee_name: 'Guru Siti QA',
            status: 'pending',
          })
          .select('id')
          .single();
        expect(fuErr).toBeNull();
        const okUpd = await guruSiti
          .from('meeting_follow_ups')
          .update({ status: 'completed', notes: 'Selesai QA' })
          .eq('id', fu!.id)
          .select('status');
        expect(okUpd.error).toBeNull();
        expect(okUpd.data?.[0]?.status).toBe('completed');

        const badUpd = await guruSiti
          .from('meeting_follow_ups')
          .update({ task: 'Diubah Ilegal' })
          .eq('id', fu!.id)
          .select('id');
        expect(badUpd.error).not.toBeNull();
      }
    } finally {
      if (publicMeetingId) await service.from('school_meetings').delete().eq('id', publicMeetingId);
      if (secretMeetingId) await service.from('school_meetings').delete().eq('id', secretMeetingId);
      if (kpLinkId) await service.from('teacher_positions').delete().eq('id', kpLinkId);
      await removeTempUsers([tempKp]);
    }
  });
});

describe('Hardening 066 (akun nonaktif, path trigger & storage bypass)', () => {
  it('akun nonaktif (profiles.is_active = false) tidak lolos helper RLS maupun baca students/payment_invoices', async () => {
    const tempMurid = await createTempUser('murid');
    try {
      const { error: offErr } = await service
        .from('profiles')
        .update({ is_active: false })
        .eq('id', tempMurid.id);
      expect(offErr).toBeNull();

      const [roleRes, studentIdRes, studentsRes, invoicesRes] = await Promise.all([
        tempMurid.client.rpc('current_user_role'),
        tempMurid.client.rpc('get_current_student_id'),
        tempMurid.client.from('students').select('id').eq('profile_id', tempMurid.id),
        tempMurid.client.from('payment_invoices').select('id').limit(5),
      ]);
      expect(roleRes.data).toBeNull();
      expect(studentIdRes.data).toBeNull();
      expect(studentsRes.data ?? []).toHaveLength(0);
      expect(invoicesRes.data ?? []).toHaveLength(0);
    } finally {
      await removeTempUsers([tempMurid]);
    }
  });

  it('trigger teacher_leave_requests menolak attachment_path di luar folder guru sendiri atau path traversal', async () => {
    const { data: me } = await guruSiti.auth.getUser();
    const { data: sitiTeacher } = await service
      .from('teachers')
      .select('id')
      .eq('profile_id', me.user!.id)
      .single();
    expect(sitiTeacher).not.toBeNull();

    const { data: otherTeacher } = await service
      .from('teachers')
      .select('id')
      .neq('id', sitiTeacher!.id)
      .eq('is_active', true)
      .limit(1)
      .single();
    expect(otherTeacher).not.toBeNull();

    const basePayload = {
      teacher_id: sitiTeacher!.id,
      category: 'izin' as const,
      reason: 'QA Uji Path Guard',
      start_date: '2027-02-01',
      end_date: '2027-02-01',
      substitute_teacher_id: otherTeacher!.id,
    };

    const crossFolder = await guruSiti
      .from('teacher_leave_requests')
      .insert({ ...basePayload, attachment_path: '00000000-0000-0000-0000-000000000000/fake.pdf' });
    expect(crossFolder.error).not.toBeNull();

    const traversal = await guruSiti
      .from('teacher_leave_requests')
      .insert({ ...basePayload, attachment_path: `${sitiTeacher!.id}/../other.pdf` });
    expect(traversal.error).not.toBeNull();
  });

  it('upload langsung dari client ke bucket images ditolak setelah policy Staff upload images dihapus', async () => {
    const testPath = `qa-policy-check/direct-${Date.now()}.png`;
    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const res = await admin.storage
      .from('images')
      .upload(testPath, new Blob([pngHeader], { type: 'image/png' }));
    expect(res.error).not.toBeNull();
    if (!res.error) {
      await service.storage.from('images').remove([testPath]);
    }
  });
});

describe('Buku Tamu Sekolah & Jabatan TU (070)', () => {
  it('murid, wali, dan guru tanpa jabatan TU ditolak; admin dapat CRUD dengan cleanup', async () => {
    const sample = {
      visit_date: '2027-01-01',
      check_in_time: '08:30',
      visitor_name: 'Tamu Uji RLS',
      visitor_category: 'orang_tua' as const,
      visitor_count: 1,
      purpose: 'Pengujian RLS buku tamu',
      host_name: 'Tata Usaha',
      status: 'visiting' as const,
    };

    const { data: created, error: createErr } = await admin
      .from('school_guest_books')
      .insert(sample)
      .select('id, status')
      .single();
    expect(createErr).toBeNull();
    expect(created).not.toBeNull();
    const id = created!.id;

    try {
      expect((await countRows(anon, 'school_guest_books', 'id', id)).n).toBe(0);
      expect((await countRows(muridQa, 'school_guest_books', 'id', id)).n).toBe(0);
      expect((await countRows(waliQa, 'school_guest_books', 'id', id)).n).toBe(0);
      expect((await countRows(guruSiti, 'school_guest_books', 'id', id)).n).toBe(0);

      const muridInsert = await muridQa.from('school_guest_books').insert(sample);
      expect(muridInsert.error).not.toBeNull();

      const guruInsert = await guruSiti.from('school_guest_books').insert(sample);
      expect(guruInsert.error).not.toBeNull();

      const { data: updated, error: updateErr } = await admin
        .from('school_guest_books')
        .update({ check_out_time: '09:15' })
        .eq('id', id)
        .select('status')
        .single();
      expect(updateErr).toBeNull();
      expect(updated?.status).toBe('completed');
    } finally {
      await service.from('school_guest_books').delete().eq('id', id);
    }
  });
});

describe('Presensi Guru Foto & Path Guard (071)', () => {
  it('trigger teacher_attendances menolak photo_path di luar folder guru atau path traversal', async () => {
    const { data: me } = await guruSiti.auth.getUser();
    const { data: sitiTeacher } = await service
      .from('teachers')
      .select('id')
      .eq('profile_id', me.user!.id)
      .single();
    expect(sitiTeacher).not.toBeNull();

    const baseRow = {
      teacher_id: sitiTeacher!.id,
      attendance_date: '2027-02-01',
      session: 'check_in',
      recorded_by: me.user!.id,
    };

    const crossFolder = await guruSiti
      .from('teacher_attendances')
      .insert({ ...baseRow, photo_path: '00000000-0000-0000-0000-000000000000/2027-02/fake.webp' });
    expect(crossFolder.error).not.toBeNull();

    const traversal = await guruSiti
      .from('teacher_attendances')
      .insert({ ...baseRow, photo_path: `${sitiTeacher!.id}/../other.webp` });
    expect(traversal.error).not.toBeNull();
  });
});
