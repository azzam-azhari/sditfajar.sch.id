import { describe, expect, it } from 'vitest';
import {
  GRADE3_LEVELS,
  calculatePointsForCorrect,
  calculateResultSummary,
  compareFractions,
  determineDuelWinner,
  formatFraction,
  generateQuestion,
  generateQuestionDeck,
  type BaseAnswerRecord,
} from './mul-div-fraction-grade3';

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

describe('mul-div-fraction-grade3 engine', () => {
  it('formatFraction dan compareFractions bekerja akurat', () => {
    expect(formatFraction(3, 4)).toBe('3/4');
    expect(formatFraction(1, 2)).toBe('1/2');
    expect(formatFraction(5, 8)).toBe('5/8');

    expect(compareFractions({ numerator: 1, denominator: 2 }, { numerator: 2, denominator: 4 })).toBe(0);
    expect(compareFractions({ numerator: 3, denominator: 4 }, { numerator: 2, denominator: 4 })).toBeGreaterThan(0);
    expect(compareFractions({ numerator: 1, denominator: 5 }, { numerator: 1, denominator: 3 })).toBeLessThan(0);
  });

  for (const level of GRADE3_LEVELS) {
    it(`menghasilkan 200 soal valid untuk level ${level.id}`, () => {
      const rng = makeSeededRng(3030 + level.id.length * 149);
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

        if (q.kind === 'mul_basic') {
          expect(q.groups).toBeGreaterThanOrEqual(2);
          expect(q.groups).toBeLessThanOrEqual(5);
          expect(q.perGroup).toBeGreaterThanOrEqual(2);
          expect(q.perGroup).toBeLessThanOrEqual(5);
          expect(q.answerValue).toBe(String(q.groups * q.perGroup));
          for (const c of q.choices) {
            expect(Number.isInteger(Number(c.value))).toBe(true);
            expect(Number(c.value)).toBeGreaterThan(0);
          }
        }

        if (q.kind === 'mul_advanced') {
          expect(q.rows >= 6 || q.cols >= 6).toBe(true);
          expect(q.rows).toBeGreaterThanOrEqual(2);
          expect(q.rows).toBeLessThanOrEqual(10);
          expect(q.cols).toBeGreaterThanOrEqual(2);
          expect(q.cols).toBeLessThanOrEqual(10);
          expect(q.answerValue).toBe(String(q.rows * q.cols));
          for (const c of q.choices) {
            expect(Number.isInteger(Number(c.value))).toBe(true);
            expect(Number(c.value)).toBeGreaterThan(0);
          }
        }

        if (q.kind === 'div_fair') {
          expect(q.divisor).toBeGreaterThanOrEqual(2);
          expect(q.divisor).toBeLessThanOrEqual(6);
          expect(q.quotient).toBeGreaterThanOrEqual(2);
          expect(q.quotient).toBeLessThanOrEqual(9);
          expect(q.dividend).toBe(q.divisor * q.quotient);
          expect(q.dividend % q.divisor).toBe(0);
          expect(q.answerValue).toBe(String(q.quotient));
          for (const c of q.choices) {
            expect(Number.isInteger(Number(c.value))).toBe(true);
            expect(Number(c.value)).toBeGreaterThanOrEqual(1);
          }
        }

        if (q.kind === 'fraction_read') {
          expect(q.fraction.numerator).toBeGreaterThanOrEqual(1);
          expect(q.fraction.numerator).toBeLessThan(q.fraction.denominator);
          expect(q.answerValue).toBe(formatFraction(q.fraction.numerator, q.fraction.denominator));
          if (q.shape === 'grid') {
            expect([4, 6, 8]).toContain(q.fraction.denominator);
          }
        }

        if (q.kind === 'fraction_add') {
          expect(q.leftNumerator).toBeGreaterThanOrEqual(1);
          expect(q.rightNumerator).toBeGreaterThanOrEqual(1);
          expect(q.leftNumerator + q.rightNumerator).toBeLessThanOrEqual(q.denominator);
          expect(q.answerValue).toBe(
            formatFraction(q.leftNumerator + q.rightNumerator, q.denominator)
          );
        }

        if (q.kind === 'fraction_extrema') {
          expect(q.items).toHaveLength(4);
          // Semua 4 pecahan wajib memiliki nilai rasional yang berbeda
          for (let a = 0; a < q.items.length; a += 1) {
            for (let b = a + 1; b < q.items.length; b += 1) {
              expect(compareFractions(q.items[a], q.items[b])).not.toBe(0);
            }
          }
          // Verifikasi urutan pilihan selaras dengan items
          q.items.forEach((item, idx) => {
            expect(q.choices[idx].value).toBe(formatFraction(item.numerator, item.denominator));
          });
          // Verifikasi answerValue benar-benar maksimum atau minimum
          const expectedWinner = q.items.reduce((best, curr) => {
            const cmp = compareFractions(curr, best);
            if (q.target === 'largest') return cmp > 0 ? curr : best;
            return cmp < 0 ? curr : best;
          });
          expect(q.answerValue).toBe(
            formatFraction(expectedWinner.numerator, expectedWinner.denominator)
          );
        }
      }
    });
  }

  it('generateQuestionDeck menghasilkan 30 soal campuran tanpa duplikasi berurutan', () => {
    const rng = makeSeededRng(4242);
    const deck = generateQuestionDeck('mixed_grade3', 30, undefined, 1, rng);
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
      { name: 'Faruq', records: [makeRecord(true, 20)], maxStreak: 1 },
      { name: 'Maryam', records: [makeRecord(true, 10)], maxStreak: 1 },
      2
    );
    expect(duel.winner).toBe(2);
    expect(duel.reason).toBe('race_finish');
  });
});
