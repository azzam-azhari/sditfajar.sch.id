import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createTempUser, qaFixtures, removeTempUsers, service, signIn, type TempUser } from './setup';

/**
 * Pengajar Tahsin (migrasi 021): murid binaan lintas rombel, satu pengajar aktif per murid,
 * dan hanya murid diampu / binaan yang boleh dinilai.
 * Guru Siti dan satu guru sementara diberi jabatan pengajar_tahsin lewat service role.
 */

const NOTE = 'QA-IT tahsin';
let studentId: string;
let siti: SupabaseClient;
let otherGuru: SupabaseClient;
let sitiTeacherId: string;
let otherTeacherId: string;
const createdPositions: string[] = [];
const temps: TempUser[] = [];
let sitiBaseline: boolean;

async function teacherIdOf(client: SupabaseClient): Promise<string> {
  const { data: u } = await client.auth.getUser();
  const { data } = await service.from('teachers').select('id').eq('profile_id', u.user!.id).single();
  return data!.id as string;
}

async function canRecord(client: SupabaseClient): Promise<boolean> {
  const { data } = await client.rpc('can_record_tahfidz', { p_student_id: studentId });
  return data === true;
}

beforeAll(async () => {
  studentId = (await qaFixtures()).studentId;
  siti = await signIn('guruSiti');
  const tempGuru = await createTempUser('guru');
  temps.push(tempGuru);
  otherGuru = tempGuru.client;
  [sitiTeacherId, otherTeacherId] = await Promise.all([teacherIdOf(siti), teacherIdOf(otherGuru)]);

  // Mulai bersih: murid sasaran belum punya pengajar tahsin aktif.
  await service.from('tahsin_students').update({ is_active: false, ended_at: new Date().toISOString() })
    .eq('student_id', studentId).eq('is_active', true);
  sitiBaseline = await canRecord(siti);

  const { data: position } = await service.from('positions').select('id').eq('code', 'pengajar_tahsin').single();
  if (!position) throw new Error('Jabatan pengajar_tahsin tidak ada. Jalankan supabase/migration/022_pengajar_tahsin.sql.');
  for (const teacherId of [sitiTeacherId, otherTeacherId]) {
    const { data, error } = await service.from('teacher_positions')
      .insert({ teacher_id: teacherId, position_id: position.id, is_active: true })
      .select('id').single();
    if (error || !data) throw new Error(`Gagal memberi jabatan uji: ${error?.message}`);
    createdPositions.push(data.id as string);
  }
});

afterAll(async () => {
  await service.from('tahsin_records').delete().eq('notes', NOTE);
  await service.from('tahsin_students').delete().eq('student_id', studentId).in('teacher_id', [sitiTeacherId, otherTeacherId]);
  if (createdPositions.length) await service.from('teacher_positions').delete().in('id', createdPositions);
  await removeTempUsers(temps);
});

const tahsinRecord = (teacherProfileId: string) => ({
  student_id: studentId, teacher_id: teacherProfileId, level: 'jilid_2', page_start: 5, page_end: 7,
  score_tajwid: 80, predicate: 'jayyid', record_date: '2026-11-20', notes: NOTE,
});

describe('Pengajar Tahsin', () => {
  it('pengajar tahsin dapat melihat murid lintas rombel', async () => {
    const { data } = await siti.from('students').select('id').eq('id', studentId);
    expect(data ?? []).toHaveLength(1);
  });

  it('guru tidak dapat menulis tahsin_students langsung (hanya lewat RPC)', async () => {
    const { error } = await siti.from('tahsin_students').insert({ teacher_id: sitiTeacherId, student_id: studentId });
    expect(error).not.toBeNull();
  });

  it('menambah murid binaan lalu dapat menilainya', async () => {
    const { data, error } = await siti.rpc('assign_tahsin_student', { p_student_id: studentId, p_replace: false });
    expect(error).toBeNull();
    expect(data).toMatchObject({ status: 'ok' });
    expect(await canRecord(siti)).toBe(true);

    const { data: u } = await siti.auth.getUser();
    const ins = await siti.from('tahsin_records').insert(tahsinRecord(u.user!.id)).select('id');
    expect(ins.error).toBeNull();
    expect(ins.data ?? []).toHaveLength(1);
  });

  it('nilai di luar 0–100 ditolak database', async () => {
    const { data: u } = await siti.auth.getUser();
    const { error } = await siti.from('tahsin_records').insert({ ...tahsinRecord(u.user!.id), score_tajwid: 150 });
    expect(error).not.toBeNull();
  });

  it('murid binaan guru lain menghasilkan konflik; pindah butuh replace', async () => {
    const conflict = await otherGuru.rpc('assign_tahsin_student', { p_student_id: studentId, p_replace: false });
    expect(conflict.data).toMatchObject({ status: 'conflict' });

    const moved = await otherGuru.rpc('assign_tahsin_student', { p_student_id: studentId, p_replace: true });
    expect(moved.data).toMatchObject({ status: 'ok' });

    const { data: active } = await service.from('tahsin_students').select('teacher_id')
      .eq('student_id', studentId).eq('is_active', true);
    expect(active).toEqual([{ teacher_id: otherTeacherId }]);
  });

  it('setelah dipindah, guru lama kembali ke hak semula dan tidak dapat melepas binaan guru lain', async () => {
    expect(await canRecord(siti)).toBe(sitiBaseline);
    const { data: link } = await service.from('tahsin_students').select('id')
      .eq('student_id', studentId).eq('is_active', true).single();
    const rel = await siti.from('tahsin_students').update({ is_active: false }).eq('id', link!.id).select('id');
    expect(rel.data ?? []).toHaveLength(0);
  });

  it('murid & wali dapat membaca catatan tahsin anaknya', async () => {
    const [murid, wali] = await Promise.all([signIn('muridQa'), signIn('waliQa')]);
    for (const client of [murid, wali]) {
      const { data } = await client.from('tahsin_records').select('id').eq('notes', NOTE);
      expect((data ?? []).length).toBeGreaterThan(0);
    }
  });
});
