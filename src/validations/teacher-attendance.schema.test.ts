import { describe, expect, it } from 'vitest';
import {
  attendanceLocationSettingsSchema,
  teacherAttendanceProofSchema,
} from './teacher-attendance.schema';

describe('teacher-attendance.schema', () => {
  it('menerima pengaturan 1 lokasi sekolah yang valid dengan default retensi 60 hari', () => {
    const parsed = attendanceLocationSettingsSchema.safeParse({
      attendance_location_name: 'SDIT Fajar Depok',
      attendance_latitude: -6.412345,
      attendance_longitude: 106.876543,
      attendance_radius_meters: 100,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.attendance_photo_retention_days).toBe(60);
  });

  it('menolak koordinat di luar rentang bumi', () => {
    expect(
      attendanceLocationSettingsSchema.safeParse({
        attendance_location_name: 'SDIT Fajar',
        attendance_latitude: -95,
        attendance_longitude: 106.8,
        attendance_radius_meters: 100,
      }).success
    ).toBe(false);
    expect(
      attendanceLocationSettingsSchema.safeParse({
        attendance_location_name: 'SDIT Fajar',
        attendance_latitude: -6.4,
        attendance_longitude: 185,
        attendance_radius_meters: 100,
      }).success
    ).toBe(false);
  });

  it('menolak radius dan retensi foto di luar batas', () => {
    expect(
      attendanceLocationSettingsSchema.safeParse({
        attendance_location_name: 'SDIT Fajar',
        attendance_latitude: -6.4,
        attendance_longitude: 106.8,
        attendance_radius_meters: 5,
      }).success
    ).toBe(false);
    expect(
      attendanceLocationSettingsSchema.safeParse({
        attendance_location_name: 'SDIT Fajar',
        attendance_latitude: -6.4,
        attendance_longitude: 106.8,
        attendance_radius_meters: 100,
        attendance_photo_retention_days: 10,
      }).success
    ).toBe(false);
  });

  it('menerima payload bukti presensi guru yang valid', () => {
    const parsed = teacherAttendanceProofSchema.safeParse({
      session: 'check_in',
      latitude: '-6.41234',
      longitude: '106.87654',
      accuracy: '12.5',
      note: ' ',
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.accuracy).toBe(12.5);
    expect(parsed.data.note).toBeNull();
  });

  it('menolak sesi tidak valid dan catatan melebihi 200 karakter', () => {
    expect(
      teacherAttendanceProofSchema.safeParse({
        session: 'pulang_cepat',
        latitude: -6.4,
        longitude: 106.8,
      }).success
    ).toBe(false);
    expect(
      teacherAttendanceProofSchema.safeParse({
        session: 'check_out',
        latitude: -6.4,
        longitude: 106.8,
        note: 'a'.repeat(201),
      }).success
    ).toBe(false);
  });

  it('menerima akurasi kosong sebagai null', () => {
    const parsed = teacherAttendanceProofSchema.safeParse({
      session: 'check_out',
      latitude: -6.4,
      longitude: 106.8,
      accuracy: '',
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.accuracy).toBeNull();
  });
});
