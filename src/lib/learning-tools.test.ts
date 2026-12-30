import { describe, expect, it } from 'vitest';
import {
  computeTargetRotation,
  getShortStudentLabel,
  resolveWheelWinnerIndex,
  shuffleItems,
  splitIntoRandomGroups,
  type LearningToolStudent,
} from './learning-tools';

function makeStudents(count: number): LearningToolStudent[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `s-${idx + 1}`,
    name: `Siswa ${idx + 1}`,
    nickname: idx % 3 === 0 ? `Nick${idx + 1}` : null,
    nis: `2026${String(idx + 1).padStart(3, '0')}`,
    gender: idx % 2 === 0 ? 'L' : 'P',
  }));
}

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('learning-tools helpers', () => {
  it('shuffles items without mutating the source array', () => {
    const source = [1, 2, 3, 4, 5, 6, 7, 8];
    const snapshot = [...source];
    const shuffled = shuffleItems(source, makeSeededRng(42));

    expect(source).toEqual(snapshot);
    expect(shuffled).toHaveLength(source.length);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(source);
    expect(shuffled).not.toEqual(source);
  });

  it('splits students evenly with max size difference of 1', () => {
    const students = makeStudents(17);
    const groups = splitIntoRandomGroups(students, {
      groupCount: 4,
      balanceGender: false,
      pickLeader: false,
      rng: makeSeededRng(7),
    });

    expect(groups).toHaveLength(4);
    const sizes = groups.map((g) => g.members.length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(17);

    const uniqueIds = new Set(groups.flatMap((g) => g.members.map((m) => m.id)));
    expect(uniqueIds.size).toBe(17);
    expect(groups.every((g) => g.leaderId === null)).toBe(true);
  });

  it('balances male and female students across groups when requested', () => {
    const students = makeStudents(20); // 10 L, 10 P
    const groups = splitIntoRandomGroups(students, {
      groupCount: 5,
      balanceGender: true,
      pickLeader: true,
      rng: makeSeededRng(99),
    });

    expect(groups).toHaveLength(5);
    for (const group of groups) {
      const males = group.members.filter((m) => m.gender === 'L').length;
      const females = group.members.filter((m) => m.gender === 'P').length;
      expect(males).toBe(2);
      expect(females).toBe(2);
      expect(group.leaderId).not.toBeNull();
      expect(group.members.some((m) => m.id === group.leaderId)).toBe(true);
    }
  });

  it('caps effective groups to student count and handles empty input', () => {
    expect(
      splitIntoRandomGroups([], { groupCount: 3 })
    ).toEqual([]);
    const groups = splitIntoRandomGroups(makeStudents(2), {
      groupCount: 5,
      rng: makeSeededRng(11),
    });
    expect(groups).toHaveLength(2);
    expect(groups.every((g) => g.members.length === 1)).toBe(true);
  });

  it('resolves wheel winner index accurately for target rotation round-trips', () => {
    const rng = makeSeededRng(12345);
    for (const segmentCount of [2, 5, 12, 28]) {
      let current = 0;
      for (let target = 0; target < segmentCount; target += 1) {
        const next = computeTargetRotation(current, target, segmentCount, rng);
        expect(next).toBeGreaterThanOrEqual(current + 5 * 360);
        expect(resolveWheelWinnerIndex(next, segmentCount)).toBe(target);
        current = next;
      }
    }
  });

  it('returns -1 for invalid wheel segment counts', () => {
    expect(resolveWheelWinnerIndex(0, 0)).toBe(-1);
    expect(resolveWheelWinnerIndex(90, -3)).toBe(-1);
  });

  it('formats short labels preferring nickname and truncating cleanly', () => {
    expect(
      getShortStudentLabel({
        id: '1',
        name: 'Muhammad Abdullah Azzam',
        nickname: 'Azzam',
        nis: '100',
        gender: 'L',
      })
    ).toBe('Azzam');

    expect(
      getShortStudentLabel(
        {
          id: '2',
          name: 'Abdurrahman Al-Fatih',
          nickname: null,
          nis: '101',
          gender: 'L',
        },
        10
      )
    ).toBe('Abdurrahm…');
  });
});
