import { describe, expect, it } from 'vitest';
import { SOP_CATEGORIES, SOP_STATUSES, sopSchema } from './sop.schema';

const base = {
  code: 'sop-ks-009',
  title: 'Pengelolaan Kegiatan Outing Class',
  category: 'kesiswaan' as const,
  content: '1. Ajukan proposal kegiatan.\n2. Minta persetujuan Kepala Sekolah.',
  version: '1.0',
  effective_date: '2026-07-13',
  status: 'active' as const,
};

describe('sopSchema', () => {
  it('menerima payload valid minimal dan menormalisasi kode ke huruf besar serta opsional ke null', () => {
    const parsed = sopSchema.safeParse({
      ...base,
      summary: '   ',
      legal_basis: '',
      responsible_party: undefined,
      review_date: '',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.code).toBe('SOP-KS-009');
      expect(parsed.data.summary).toBeNull();
      expect(parsed.data.legal_basis).toBeNull();
      expect(parsed.data.responsible_party).toBeNull();
      expect(parsed.data.review_date).toBeNull();
    }
  });

  it('menerima seluruh kategori dan status yang didefinisikan', () => {
    for (const category of SOP_CATEGORIES) {
      for (const status of SOP_STATUSES) {
        expect(sopSchema.safeParse({ ...base, category, status }).success).toBe(true);
      }
    }
  });

  it('menolak kode SOP tidak valid', () => {
    for (const badCode of ['A', 'SOP KS 01', '-SOP-01', 'SOP/01', 'X'.repeat(31)]) {
      expect(sopSchema.safeParse({ ...base, code: badCode }).success).toBe(false);
    }
  });

  it('menolak review_date sebelum effective_date', () => {
    const res = sopSchema.safeParse({
      ...base,
      effective_date: '2026-08-01',
      review_date: '2026-07-31',
    });
    expect(res.success).toBe(false);
  });

  it('menerima review_date sama atau setelah effective_date', () => {
    expect(
      sopSchema.safeParse({
        ...base,
        effective_date: '2026-08-01',
        review_date: '2026-08-01',
      }).success
    ).toBe(true);
    expect(
      sopSchema.safeParse({
        ...base,
        effective_date: '2026-08-01',
        review_date: '2027-08-01',
      }).success
    ).toBe(true);
  });

  it('menolak judul/isi terlalu pendek atau terlalu panjang', () => {
    expect(sopSchema.safeParse({ ...base, title: 'AB' }).success).toBe(false);
    expect(sopSchema.safeParse({ ...base, content: 'Terlalu' }).success).toBe(false);
    expect(sopSchema.safeParse({ ...base, title: 'A'.repeat(181) }).success).toBe(false);
    expect(sopSchema.safeParse({ ...base, content: 'A'.repeat(20001) }).success).toBe(false);
  });
});
