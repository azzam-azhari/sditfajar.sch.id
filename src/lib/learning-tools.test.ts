import { describe, expect, it } from 'vitest';
import {
  computeTargetRotation,
  createRandomPairs,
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

  describe('createRandomPairs', () => {
    function makeGenderedStudents(
      maleCount: number,
      femaleCount: number,
      unknownCount = 0
    ): LearningToolStudent[] {
      const result: LearningToolStudent[] = [];
      for (let i = 0; i < maleCount; i += 1) {
        result.push({
          id: `l-${i + 1}`,
          name: `Putra ${i + 1}`,
          nickname: null,
          nis: `L${i + 1}`,
          gender: 'L',
        });
      }
      for (let i = 0; i < femaleCount; i += 1) {
        result.push({
          id: `p-${i + 1}`,
          name: `Putri ${i + 1}`,
          nickname: null,
          nis: `P${i + 1}`,
          gender: 'P',
        });
      }
      for (let i = 0; i < unknownCount; i += 1) {
        result.push({
          id: `u-${i + 1}`,
          name: `Siswa U${i + 1}`,
          nickname: null,
          nis: `U${i + 1}`,
          gender: null,
        });
      }
      return result;
    }

    it('returns empty arrays for empty input', () => {
      expect(createRandomPairs([])).toEqual({ pairs: [], unpaired: [] });
    });

    it('pairs strictly same gender (L-L & P-P) by default when counts are even', () => {
      const students = makeGenderedStudents(6, 4);
      const result = createRandomPairs(students, {
        rng: makeSeededRng(101),
      });

      expect(result.unpaired).toEqual([]);
      expect(result.pairs).toHaveLength(5);
      expect(result.pairs.filter((p) => p.category === 'L-L')).toHaveLength(3);
      expect(result.pairs.filter((p) => p.category === 'P-P')).toHaveLength(2);
      for (const pair of result.pairs) {
        expect(pair.members).toHaveLength(2);
        expect(pair.isTrio).toBe(false);
        const genders = new Set(pair.members.map((m) => m.gender));
        expect(genders.size).toBe(1);
      }
    });

    it('forms trios within same gender when counts are odd and oddHandling is trio', () => {
      const students = makeGenderedStudents(5, 3);
      const result = createRandomPairs(students, {
        mode: 'same_gender',
        oddHandling: 'trio',
        rng: makeSeededRng(202),
      });

      expect(result.unpaired).toEqual([]);
      expect(result.pairs).toHaveLength(3);
      const malePairs = result.pairs.filter((p) => p.category === 'L-L');
      const femalePairs = result.pairs.filter((p) => p.category === 'P-P');
      expect(malePairs).toHaveLength(2);
      expect(malePairs.filter((p) => p.isTrio)).toHaveLength(1);
      expect(femalePairs).toHaveLength(1);
      expect(femalePairs[0].isTrio).toBe(true);
      expect(femalePairs[0].members).toHaveLength(3);
    });

    it('leaves odd students unpaired when oddHandling is solo', () => {
      const students = makeGenderedStudents(5, 3);
      const result = createRandomPairs(students, {
        mode: 'same_gender',
        oddHandling: 'solo',
        rng: makeSeededRng(303),
      });

      expect(result.pairs).toHaveLength(3);
      expect(result.pairs.every((p) => p.members.length === 2)).toBe(true);
      expect(result.unpaired).toHaveLength(2);
      expect(result.unpaired.map((u) => u.gender).sort()).toEqual(['L', 'P']);
    });

    it('never mixes a lone male with females in same_gender mode even with trio handling', () => {
      const students = makeGenderedStudents(1, 4);
      const result = createRandomPairs(students, {
        mode: 'same_gender',
        oddHandling: 'trio',
        rng: makeSeededRng(404),
      });

      expect(result.pairs).toHaveLength(2);
      expect(result.pairs.every((p) => p.category === 'P-P')).toBe(true);
      expect(result.unpaired).toHaveLength(1);
      expect(result.unpaired[0].gender).toBe('L');
    });

    it('pairs L-P in mixed_gender mode when balanced', () => {
      const students = makeGenderedStudents(4, 4);
      const result = createRandomPairs(students, {
        mode: 'mixed_gender',
        oddHandling: 'trio',
        rng: makeSeededRng(505),
      });

      expect(result.unpaired).toEqual([]);
      expect(result.pairs).toHaveLength(4);
      expect(result.pairs.every((p) => p.category === 'L-P')).toBe(true);
    });

    it('handles unequal counts in mixed_gender mode and any mode', () => {
      const students = makeGenderedStudents(5, 2);
      const mixedTrio = createRandomPairs(students, {
        mode: 'mixed_gender',
        oddHandling: 'trio',
        rng: makeSeededRng(606),
      });
      expect(mixedTrio.unpaired).toEqual([]);
      expect(mixedTrio.pairs).toHaveLength(3);
      expect(mixedTrio.pairs.filter((p) => p.category === 'L-P')).toHaveLength(2);
      expect(mixedTrio.pairs.filter((p) => p.isTrio)).toHaveLength(1);

      const mixedSolo = createRandomPairs(students, {
        mode: 'mixed_gender',
        oddHandling: 'solo',
        rng: makeSeededRng(606),
      });
      expect(mixedSolo.pairs).toHaveLength(3);
      expect(mixedSolo.unpaired).toHaveLength(1);

      const anySolo = createRandomPairs(makeGenderedStudents(2, 2, 1), {
        mode: 'any',
        oddHandling: 'solo',
        rng: makeSeededRng(707),
      });
      expect(anySolo.pairs).toHaveLength(2);
      expect(anySolo.unpaired).toHaveLength(1);
    });
  });
});
