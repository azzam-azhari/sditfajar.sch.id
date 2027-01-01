import { describe, expect, it } from 'vitest';
import {
  encodeStudentQrPayload,
  evaluateQrCheckInStatus,
  formatJakartaTimeHHMM,
  normalizeQrDeadline,
  parseStudentQrPayload,
} from './student-qr';

describe('student-qr', () => {
  it('encodes standard hex token into compact uppercase 15-char alphanumeric payload', () => {
    const token = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6';
    const payload = encodeStudentQrPayload(token);
    expect(payload).toBe('SF:A1B2C3D4E5F6');
    expect(payload).toHaveLength(15);
    expect(parseStudentQrPayload(payload)).toEqual({ kind: 'short_token', value: 'a1b2c3d4e5f6' });
    expect(parseStudentQrPayload('  sf:a1b2c3d4e5f6  ')).toEqual({
      kind: 'short_token',
      value: 'a1b2c3d4e5f6',
    });
  });

  it('remains backward compatible with legacy SDITFAJAR:STU payload, raw hex, and NIS', () => {
    const token = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6';
    expect(parseStudentQrPayload(`SDITFAJAR:STU:${token}`)).toEqual({ kind: 'token', value: token });
    expect(parseStudentQrPayload(`  sditfajar:stu:${token}  `)).toEqual({
      kind: 'token',
      value: token,
    });
    expect(parseStudentQrPayload(token)).toEqual({ kind: 'token', value: token });
    expect(parseStudentQrPayload('20260309')).toEqual({ kind: 'nis', value: '20260309' });
  });

  it('rejects empty or invalid payloads', () => {
    expect(parseStudentQrPayload('')).toBeNull();
    expect(parseStudentQrPayload('SF:123')).toBeNull();
    expect(parseStudentQrPayload('SDITFAJAR:STU:short')).toBeNull();
    expect(parseStudentQrPayload('https://example.com')).toBeNull();
    expect(parseStudentQrPayload('12')).toBeNull();
  });

  it('evaluates Jakarta 07:00 check-in deadline accurately', () => {
    // 06:59 WIB = 23:59 UTC hari sebelumnya
    expect(evaluateQrCheckInStatus(new Date('2027-01-01T23:59:00Z'), '07:00')).toMatchObject({
      status: 'on_time',
      lateMinutes: 0,
      jakartaTime: '06:59',
      jakartaDate: '2027-01-02',
    });

    // 07:00 WIB = 00:00 UTC
    expect(evaluateQrCheckInStatus(new Date('2027-01-02T00:00:45Z'), '07:00')).toMatchObject({
      status: 'on_time',
      lateMinutes: 0,
      jakartaTime: '07:00',
    });

    // 07:01 WIB = 00:01 UTC
    expect(evaluateQrCheckInStatus(new Date('2027-01-02T00:01:00Z'), '07:00')).toMatchObject({
      status: 'late',
      lateMinutes: 1,
      jakartaTime: '07:01',
    });

    // 07:35 WIB = 00:35 UTC
    expect(evaluateQrCheckInStatus(new Date('2027-01-02T00:35:00Z'), '07:00')).toMatchObject({
      status: 'late',
      lateMinutes: 35,
      jakartaTime: '07:35',
    });
  });

  it('handles custom and invalid deadline fallback', () => {
    expect(normalizeQrDeadline('07:15')).toBe('07:15');
    expect(normalizeQrDeadline('25:99')).toBe('07:00');
    expect(normalizeQrDeadline(null)).toBe('07:00');

    expect(evaluateQrCheckInStatus(new Date('2027-01-02T00:10:00Z'), '07:15')).toMatchObject({
      status: 'on_time',
      lateMinutes: 0,
    });
  });

  it('formats Jakarta HH:MM timestamps safely', () => {
    expect(formatJakartaTimeHHMM('2027-01-02T00:05:00Z')).toBe('07:05');
    expect(formatJakartaTimeHHMM(null)).toBe('-');
    expect(formatJakartaTimeHHMM('invalid')).toBe('-');
  });
});
