import { describe, expect, it } from 'vitest';
import {
  GRADE6_LEVELS,
  calculatePointsForCorrect,
  calculateResultSummary,
  computeCubeSurfaceArea,
  computeCubeVolume,
  computeCuboidSurfaceArea,
  computeCuboidVolume,
  computeMean,
  computeMedian,
  computeUniqueMode,
  determineDuelWinner,
  formatCm,
  formatCm2,
  formatCm3,
  formatFraction,
  gcd,
  generateQuestion,
  generateQuestionDeck,
  getDiceMatchingFaces,
  simplifyFraction,
  type BaseAnswerRecord,
} from './solid-stats-grade6';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function makeRecord(isCorrect: boolean, pointsEarned: number): BaseAnswerRecord {
  return { isCorrect, pointsEarned };
}

describe('solid-stats-grade6 engine', () => {
  it('helper bangun ruang, statistika, dan pecahan bekerja akurat', () => {
    expect(gcd(6, 8)).toBe(2);
    expect(simplifyFraction(6, 8)).toEqual({ numerator: 3, denominator: 4 });
    expect(formatFraction(3, 4)).toBe('3/4');

    expect(computeCubeVolume(4)).toBe(64);
    expect(computeCuboidVolume(5, 3, 4)).toBe(60);
    expect(computeCubeSurfaceArea(4)).toBe(96);
    expect(computeCuboidSurfaceArea(5, 3, 4)).toBe(94);

    expect(computeMean([6, 8, 10, 8])).toBe(8);
    expect(computeMedian([10, 5, 7, 3, 8])).toBe(7);
    expect(computeUniqueMode([4, 7, 7, 5, 7, 9])).toBe(7);

    expect(formatCm(5)).toBe('5 cm');
    expect(formatCm2(96)).toBe('96 cm²');
    expect(formatCm3(60)).toBe('60 cm³');
    expect(getDiceMatchingFaces('even')).toEqual([2, 4, 6]);
    expect(getDiceMatchingFaces('mul3')).toEqual([3, 6]);
  });

  for (const level of GRADE6_LEVELS) {
    it(`menghasilkan 200 soal valid untuk level ${level.id}`, () => {
      const rng = makeSeededRng(6060 + level.id.length * 211);
      let prevKey: string | undefined;

      for (let i = 0; i < 200; i += 1) {
        const q = generateQuestion(level.id, prevKey, i, rng);

        expect(q.choices).toHaveLength(4);
        expect(new Set(q.choices.map((c) => c.value)).size).toBe(4);
        expect(new Set(q.choices.map((c) => c.label)).size).toBe(4);
        expect(q.choices.some((c) => c.value === q.answerValue)).toBe(true);
        expect(q.prompt.trim().length).toBeGreaterThan(0);
        expect(q.explanation.trim().length).toBeGreaterThan(0);
        expect(q.shortSummary.trim().length).toBeGreaterThan(0);

        if (prevKey) {
          expect(q.key).not.toBe(prevKey);
        }
        prevKey = q.key;

        if (q.kind === 'cube_vol') {
          expect(q.volume).toBe(computeCubeVolume(q.side));
          expect(q.answerValue).toBe(String(q.volume));
        }

        if (q.kind === 'cuboid_vol') {
          expect(q.volume).toBe(computeCuboidVolume(q.length, q.width, q.height));
          expect(q.answerValue).toBe(String(q.volume));
        }

        if (q.kind === 'surface_area') {
          const expected = q.isCube
            ? computeCubeSurfaceArea(q.length)
            : computeCuboidSurfaceArea(q.length, q.width, q.height);
          expect(q.surfaceArea).toBe(expected);
          expect(q.answerValue).toBe(String(expected));
        }

        if (q.kind === 'missing_dim_3d') {
          expect(q.volume).toBe(q.length * q.width * q.height);
          const expected =
            q.missingAxis === 'length'
              ? q.length
              : q.missingAxis === 'width'
                ? q.width
                : q.height;
          expect(q.answerValue).toBe(String(expected));
        }

        if (q.kind === 'mean_data') {
          expect(q.sum).toBe(q.mean * q.values.length);
          expect(Number.isInteger(q.mean)).toBe(true);
          expect(computeMean(q.values)).toBe(q.mean);
          expect(q.answerValue).toBe(String(q.mean));
        }

        if (q.kind === 'median_data') {
          expect(q.values.length % 2).toBe(1);
          expect(q.median).toBe(computeMedian(q.values));
          expect(Number.isInteger(q.median)).toBe(true);
          expect(q.answerValue).toBe(String(q.median));
        }

        if (q.kind === 'mode_data') {
          const counts = new Map<number, number>();
          for (const v of q.values) counts.set(v, (counts.get(v) ?? 0) + 1);
          const maxFreq = Math.max(...counts.values());
          const winners = Array.from(counts.entries()).filter(([, c]) => c === maxFreq);
          expect(winners).toHaveLength(1);
          expect(winners[0][0]).toBe(q.mode);
          expect(winners[0][1]).toBe(q.modeFrequency);
          expect(q.answerValue).toBe(String(q.mode));
        }

        if (q.kind === 'prob_spinner' || q.kind === 'prob_bag') {
          expect(gcd(q.simpleNum, q.simpleDen)).toBe(1);
          expect(q.answerValue).toBe(formatFraction(q.simpleNum, q.simpleDen));
          // Pastikan tidak ada dua pilihan ekuivalen secara rasional
          const parsed = q.choices.map((c) => c.value.split('/').map(Number));
          for (let a = 0; a < parsed.length; a += 1) {
            for (let b = a + 1; b < parsed.length; b += 1) {
              expect(parsed[a][0] * parsed[b][1]).not.toBe(parsed[b][0] * parsed[a][1]);
            }
          }
        }
      }
    });
  }

  it('generateQuestionDeck menghasilkan 30 soal campuran tanpa duplikasi berurutan', () => {
    const rng = makeSeededRng(6262);
    const deck = generateQuestionDeck('mixed_grade6', 30, undefined, 1, rng);
    expect(deck).toHaveLength(30);
    for (let i = 1; i < deck.length; i += 1) {
      expect(deck[i].key).not.toBe(deck[i - 1].key);
    }
  });

  it('shared scoring & duel winner helpers bekerja akurat', () => {
    expect(calculatePointsForCorrect(1)).toBe(10);
    expect(calculatePointsForCorrect(3)).toBe(12);
    expect(calculatePointsForCorrect(10)).toBe(20);

    const summary = calculateResultSummary(
      [
        makeRecord(true, 10),
        makeRecord(true, 10),
        makeRecord(true, 12),
        makeRecord(true, 14),
        makeRecord(true, 16),
      ],
      5
    );
    expect(summary.stars).toBe(3);
    expect(summary.score).toBe(62);
    expect(summary.accuracy).toBe(100);

    const duel = determineDuelWinner(
      { name: 'Naufal', records: [makeRecord(true, 20)], maxStreak: 1 },
      { name: 'Salma', records: [makeRecord(true, 10)], maxStreak: 1 },
      1
    );
    expect(duel.winner).toBe(1);
    expect(duel.reason).toBe('race_finish');
  });
});
