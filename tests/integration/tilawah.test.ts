import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createTempUser, qaFixtures, removeTempUsers, service, signIn, type TempUser } from './setup';

/**
 * Catatan bacaan Al-Qur'an (migrasi 023): Pengajar Tahsin mencatat bacaan murid binaannya;
 * guru tanpa hak ditolak RLS; murid & wali dapat membaca catatan miliknya/anaknya.
 * Guru sementara diberi jabatan pengajar_tahsin lalu mengambil murid QA sebagai binaan.
 */

const NOTE = 'QA-IT tilawah';
let studentId: string;
let pengajar: SupabaseClient;
let outsider: SupabaseClient;
let pengajarTeacherId: string;
let pengajarProfileId: string;
let outsiderProfileId: string;
let previousHolder: string | null = null;
const temps: TempUser[] = [];
const createdPositions: string[] = [];

const reading = (teacherProfileId: string) => ({
  student_id: studentId, teacher_id: teacherProfileId,
  surah_start: 78, ayat_start: 1, surah_end: 78, ayat_end: 20,
  score_kelancaran: 85, predicate: 'jayyid_jiddan', record_date: '2026-11-20', notes: NOTE,
});

beforeAll(async () => {
  studentId = (await qaFixtures()).studentId;
  const [a, b] = await Promise.all([createTempUser('guru'), createTempUser('guru')]);
  temps.push(a, b);
  pengajar = a.client;
  outsider = b.client;
  pengajarProfileId = (await pengajar.auth.getUser()).data.user!.id;
  outsiderProfileId = (await outsider.auth.getUser()).data.user!.id;
  const { data: t } = await service.from('teachers').select('id').eq('profile_id', pengajarProfileId).single();
  pengajarTeacherId = t!.id as string;

  // Ingat pemegang binaan saat ini agar bisa dikembalikan setelah tes.
  const { data: holder } = await service.from('tahsin_students').select('teacher_id')
    .eq('student_id', studentId).eq('is_active', true).maybeSingle();
  previousHolder = (holder?.teacher_id as string | undefined) ?? null;

  const { data: position } = await service.from('positions').select('id').eq('code', 'pengajar_tahsin').single();
  if (!position) throw new Error('Jabatan pengajar_tahsin tidak ada. Jalankan supabase/migration/022_pengajar_tahsin.sql.');
  const { data: tp, error } = await service.from('teacher_positions')
    .insert({ teacher_id: pengajarTeacherId, position_id: position.id, is_active: true })
    .select('id').single();
  if (error || !tp) throw new Error(`Gagal memberi jabatan uji: ${error?.message}`);
  createdPositions.push(tp.id as string);

  const assigned = await pengajar.rpc('assign_tahsin_student', { p_student_id: studentId, p_replace: true });
  if (assigned.error) throw new Error(`Gagal mengambil murid binaan: ${assigned.error.message}`);
});

afterAll(async () => {
  await service.from('tilawah_records').delete().eq('notes', NOTE);
  await service.from('tahsin_students').delete().eq('student_id', studentId).eq('teacher_id', pengajarTeacherId);
  if (previousHolder) {
    const { data: last } = await service.from('tahsin_students').select('id')
      .eq('student_id', studentId).eq('teacher_id', previousHolder)
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (last) await service.from('tahsin_students').update({ is_active: true, ended_at: null }).eq('id', last.id);
  }
  if (createdPositions.length) await service.from('teacher_positions').delete().in('id', createdPositions);
  await removeTempUsers(temps);
});

describe('Catatan bacaan (tilawah)', () => {
  it('pengajar tahsin dapat mencatat bacaan murid binaannya', async () => {
    const { data, error } = await pengajar.from('tilawah_records').insert(reading(pengajarProfileId)).select('id');
    expect(error).toBeNull();
    expect(data ?? []).toHaveLength(1);
  });

  it('rentang mundur ditolak database', async () => {
    const { error } = await pengajar.from('tilawah_records')
      .insert({ ...reading(pengajarProfileId), surah_start: 79, ayat_start: 1, surah_end: 78, ayat_end: 5 });
    expect(error).not.toBeNull();
  });

  it('guru yang bukan pengampu/binaan tidak dapat mencatat maupun membaca', async () => {
    const ins = await outsider.from('tilawah_records').insert(reading(outsiderProfileId)).select('id');
    expect(ins.error).not.toBeNull();
    const { data } = await outsider.from('tilawah_records').select('id').eq('notes', NOTE);
    expect(data ?? []).toHaveLength(0);
  });

  it('pengajar tidak dapat mencatat atas nama guru lain', async () => {
    const { error } = await pengajar.from('tilawah_records').insert(reading(outsiderProfileId));
    expect(error).not.toBeNull();
  });

  it('murid & wali dapat membaca catatan bacaan', async () => {
    const [murid, wali] = await Promise.all([signIn('muridQa'), signIn('waliQa')]);
    for (const client of [murid, wali]) {
      const { data } = await client.from('tilawah_records').select('id').eq('notes', NOTE);
      expect((data ?? []).length).toBeGreaterThan(0);
    }
  });
});
