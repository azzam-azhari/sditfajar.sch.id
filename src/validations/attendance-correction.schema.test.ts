import { describe, expect, it } from 'vitest';
import {
  formatClockDot,
  formatCompactDate,
  formatDurationDot,
  normalizeTimeToDot,
  normalizeTimeToPg,
  resolveDurationLabel,
  reviewAttendanceCorrectionSchema,
  submitAttendanceCorrectionSchema,
} from './attendance-correction.schema';

describe('attendance-correction.schema', () => {
  it('menerima pengajuan valid dengan format titik dan titik dua', () => {
    expect(
      submitAttendanceCorrectionSchema.safeParse({
        attendance_date: '2027-01-04',
        requested_check_in: '06.55',
        requested_check_out: '15.00',
        reason: 'Lupa menekan tombol check-in di gerbang sekolah.',
      }).success
    ).toBe(true);

    expect(
      submitAttendanceCorrectionSchema.safeParse({
        attendance_date: '2027-01-04',
        requested_check_in: '06:55',
        requested_check_out: '',
        reason: 'Kendala jaringan saat absen pagi.',
      }).success
    ).toBe(true);
  });

  it('mengizinkan jam pulang null/kosong dan menolak jam pulang <= jam masuk', () => {
    const emptyOut = submitAttendanceCorrectionSchema.safeParse({
      attendance_date: '2027-01-04',
      requested_check_in: '07.00',
      requested_check_out: null,
      reason: 'Kendala sinyal di sekolah.',
    });
    expect(emptyOut.success).toBe(true);

    const equalTimes = submitAttendanceCorrectionSchema.safeParse({
      attendance_date: '2027-01-04',
      requested_check_in: '07.00',
      requested_check_out: '07.00',
      reason: 'Pengajuan koreksi jam.',
    });
    expect(equalTimes.success).toBe(false);

    const earlierOut = submitAttendanceCorrectionSchema.safeParse({
      attendance_date: '2027-01-04',
      requested_check_in: '08.00',
      requested_check_out: '07.30',
      reason: 'Pengajuan koreksi jam.',
    });
    expect(earlierOut.success).toBe(false);
  });

  it('menolak alasan terlalu pendek/panjang dan format jam invalid', () => {
    expect(
      submitAttendanceCorrectionSchema.safeParse({
        attendance_date: '2027-01-04',
        requested_check_in: '25.00',
        reason: 'Alasan cukup panjang.',
      }).success
    ).toBe(false);

    expect(
      submitAttendanceCorrectionSchema.safeParse({
        attendance_date: '2027-01-04',
        requested_check_in: '07.00',
        reason: 'abc',
      }).success
    ).toBe(false);

    expect(
      submitAttendanceCorrectionSchema.safeParse({
        attendance_date: '2027-01-04',
        requested_check_in: '07.00',
        reason: 'a'.repeat(501),
      }).success
    ).toBe(false);
  });

  it('memvalidasi keputusan review Kepala Sekolah', () => {
    expect(
      reviewAttendanceCorrectionSchema.safeParse({
        id: '11111111-1111-4111-8111-111111111111',
        decision: 'approved',
        note: 'Diterima sesuai laporan piket.',
      }).success
    ).toBe(true);

    expect(
      reviewAttendanceCorrectionSchema.safeParse({
        id: 'bukan-uuid',
        decision: 'rejected',
      }).success
    ).toBe(false);
  });

  it('menormalisasi format waktu titik dan Postgres', () => {
    expect(normalizeTimeToPg('07.05')).toBe('07:05');
    expect(normalizeTimeToPg('07:05:00')).toBe('07:05');
    expect(normalizeTimeToDot('07:15:00')).toBe('07.15');
    expect(normalizeTimeToDot('07:00')).toBe('07.00');
    expect(normalizeTimeToDot(null)).toBe('-');
  });

  it('memformat tanggal ringkas mobile sesuai aturan Hari,DD/MM/YYYY', () => {
    expect(formatCompactDate('2027-01-01')).toBe('Jumat,01/01/2027');
    expect(formatCompactDate('2027-01-04')).toBe('Senin,04/01/2027');
  });

  it('memformat jam WIB dan durasi HH.MM dengan zero padding', () => {
    // 2027-01-04T00:00:00Z = 07.00 WIB
    expect(formatClockDot('2027-01-04T00:00:00Z')).toBe('07.00');
    expect(formatDurationDot('2027-01-04T00:00:00Z', '2027-01-04T07:45:00Z')).toBe('07.45');
    expect(formatDurationDot('2027-01-04T00:00:00Z', '2027-01-04T00:05:00Z')).toBe('00.05');
    expect(formatDurationDot('2027-01-04T08:00:00Z', '2027-01-04T07:00:00Z')).toBe('-');
    expect(formatDurationDot('2027-01-04T00:00:00Z', null)).toBe('-');
  });

  it('menerapkan prioritas kolom Durasi: Izin > Libur > Alpa > durasi aktual > -', () => {
    const today = '2027-01-06'; // Rabu

    // Izin selalu menang (termasuk di akhir pekan atau bila ada check-in/out atau hari sudah lewat)
    expect(
      resolveDurationLabel({
        date: '2027-01-02', // Sabtu
        checkInIso: '2027-01-02T00:00:00Z',
        checkOutIso: '2027-01-02T07:00:00Z',
        hasLeave: true,
        today,
      })
    ).toBe('Izin');
    expect(
      resolveDurationLabel({
        date: '2027-01-04', // Senin lampau
        checkInIso: null,
        checkOutIso: null,
        hasLeave: true,
        today,
      })
    ).toBe('Izin');

    // Akhir pekan tanpa izin (termasuk lampau) -> Libur
    expect(
      resolveDurationLabel({
        date: '2027-01-02', // Sabtu
        checkInIso: '2027-01-02T00:00:00Z',
        checkOutIso: '2027-01-02T07:00:00Z',
        hasLeave: false,
        today,
      })
    ).toBe('Libur');
    expect(
      resolveDurationLabel({
        date: '2027-01-03', // Minggu lampau
        checkInIso: null,
        checkOutIso: null,
        hasLeave: false,
        today,
      })
    ).toBe('Libur');

    // Hari kerja lampau tanpa catatan presensi & tanpa izin -> Alpa
    expect(
      resolveDurationLabel({
        date: '2027-01-05', // Selasa lampau
        checkInIso: null,
        checkOutIso: null,
        hasLeave: false,
        hasRecord: false,
        today,
      })
    ).toBe('Alpa');

    // Status eksplisit 'absent' -> Alpa
    expect(
      resolveDurationLabel({
        date: '2027-01-06',
        checkInIso: null,
        checkOutIso: null,
        hasLeave: false,
        hasRecord: true,
        status: 'absent',
        today,
      })
    ).toBe('Alpa');

    // Hari ini atau masa depan tanpa presensi -> -
    expect(
      resolveDurationLabel({
        date: '2027-01-06', // Hari ini
        checkInIso: null,
        checkOutIso: null,
        hasLeave: false,
        hasRecord: false,
        today,
      })
    ).toBe('-');
    expect(
      resolveDurationLabel({
        date: '2027-01-07', // Besok
        checkInIso: null,
        checkOutIso: null,
        hasLeave: false,
        hasRecord: false,
        today,
      })
    ).toBe('-');

    // Hari kerja dengan check-in & check-out -> HH.MM
    expect(
      resolveDurationLabel({
        date: '2027-01-04', // Senin
        checkInIso: '2027-01-04T00:00:00Z',
        checkOutIso: '2027-01-04T07:30:00Z',
        hasLeave: false,
        hasRecord: true,
        today,
      })
    ).toBe('07.30');

    // Hari kerja lampau yang sudah check-in tanpa check-out -> - (bukan Alpa)
    expect(
      resolveDurationLabel({
        date: '2027-01-04',
        checkInIso: '2027-01-04T00:00:00Z',
        checkOutIso: null,
        hasLeave: false,
        hasRecord: true,
        today,
      })
    ).toBe('-');
  });
});
