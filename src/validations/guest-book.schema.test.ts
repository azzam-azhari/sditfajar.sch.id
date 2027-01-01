import { describe, expect, it } from 'vitest';
import { checkOutGuestSchema, guestBookSchema } from './guest-book.schema';

const VALID_BASE = {
  visit_date: '2027-01-01',
  check_in_time: '08:30',
  check_out_time: '',
  visitor_name: 'Budi Santoso',
  visitor_category: 'orang_tua' as const,
  institution: '',
  phone: '',
  visitor_count: 1,
  purpose: 'Konsultasi perkembangan belajar anak',
  host_teacher_id: '',
  host_name: 'Wali Kelas 3A',
  identity_type: '',
  identity_note: '',
  status: 'visiting' as const,
  notes: '',
};

describe('guest-book.schema', () => {
  it('menerima input kunjungan tamu yang valid dan menormalisasi kolom opsional kosong ke null', () => {
    const parsed = guestBookSchema.safeParse(VALID_BASE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(parsed.data.check_out_time).toBeNull();
    expect(parsed.data.institution).toBeNull();
    expect(parsed.data.phone).toBeNull();
    expect(parsed.data.host_teacher_id).toBeNull();
    expect(parsed.data.identity_type).toBeNull();
    expect(parsed.data.identity_note).toBeNull();
    expect(parsed.data.notes).toBeNull();
    expect(parsed.data.status).toBe('visiting');
  });

  it('otomatis mengubah status menjadi completed saat check_out_time diisi', () => {
    const parsed = guestBookSchema.safeParse({
      ...VALID_BASE,
      check_out_time: '09:45',
      status: 'visiting',
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(parsed.data.check_out_time).toBe('09:45');
    expect(parsed.data.status).toBe('completed');
  });

  it('menolak check_out_time yang lebih awal dari check_in_time', () => {
    const parsed = guestBookSchema.safeParse({
      ...VALID_BASE,
      check_in_time: '10:00',
      check_out_time: '09:15',
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    expect(parsed.error.flatten().fieldErrors.check_out_time?.length).toBeGreaterThan(0);
  });

  it('menolak jumlah tamu di luar rentang 1 sampai 100', () => {
    expect(guestBookSchema.safeParse({ ...VALID_BASE, visitor_count: 0 }).success).toBe(false);
    expect(guestBookSchema.safeParse({ ...VALID_BASE, visitor_count: 101 }).success).toBe(false);
    expect(guestBookSchema.safeParse({ ...VALID_BASE, visitor_count: 3.5 }).success).toBe(false);
  });

  it('memvalidasi host_teacher_id berupa UUID bila diisi dan mengizinkan string valid', () => {
    expect(
      guestBookSchema.safeParse({ ...VALID_BASE, host_teacher_id: 'bukan-uuid' }).success
    ).toBe(false);
    expect(
      guestBookSchema.safeParse({
        ...VALID_BASE,
        host_teacher_id: '11111111-1111-4111-8111-111111111111',
      }).success
    ).toBe(true);
  });

  it('memvalidasi checkOutGuestSchema untuk format jam HH:MM', () => {
    expect(checkOutGuestSchema.safeParse({ check_out_time: '11:30' }).success).toBe(true);
    expect(checkOutGuestSchema.safeParse({ check_out_time: '25:00' }).success).toBe(false);
    expect(checkOutGuestSchema.safeParse({ check_out_time: '8:30' }).success).toBe(false);
  });
});
