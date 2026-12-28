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
  it.each(['student_registration_applications', 'profiles', 'students', 'payment_invoices', 'grades', 'payment_proofs', 'payment_settings'])(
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
