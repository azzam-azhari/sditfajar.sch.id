import { describe, expect, it } from 'vitest';
import { summarizeExtracurricularAttendance } from '../extracurricular-summary';

describe('summarizeExtracurricularAttendance', () => {
  it('returns zeroes and null rate when empty', () => {
    expect(summarizeExtracurricularAttendance([])).toEqual({
      present: 0,
      excused: 0,
      sick: 0,
      absent: 0,
      total: 0,
      rate: null,
    });
  });

  it('aggregates mixed attendance statuses and rounds rate', () => {
    const result = summarizeExtracurricularAttendance([
      { status: 'present' },
      { status: 'present' },
      { status: 'excused' },
      { status: 'sick' },
      { status: 'absent' },
      { status: 'present' },
    ]);

    expect(result).toEqual({
      present: 3,
      excused: 1,
      sick: 1,
      absent: 1,
      total: 6,
      rate: 50,
    });
  });

  it('returns 100% when all present and 0% when none present', () => {
    expect(
      summarizeExtracurricularAttendance([{ status: 'present' }, { status: 'present' }]).rate
    ).toBe(100);
    expect(
      summarizeExtracurricularAttendance([{ status: 'absent' }, { status: 'excused' }]).rate
    ).toBe(0);
  });

  it('rounds non-integer attendance rate to nearest integer', () => {
    expect(
      summarizeExtracurricularAttendance([
        { status: 'present' },
        { status: 'present' },
        { status: 'absent' },
      ]).rate
    ).toBe(67);
  });
});
