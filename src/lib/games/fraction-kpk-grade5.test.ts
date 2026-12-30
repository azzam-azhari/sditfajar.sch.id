import { describe, expect, it } from 'vitest';
import {
  GRADE5_LEVELS,
  calculatePointsForCorrect,
  calculateResultSummary,
  determineDuelWinner,
  formatDecimalHundredths,
  formatFraction,
  formatPercent,
  formatRupiah,
  gcd,
  generateQuestion,
  generateQuestionDeck,
  getFactors,
  lcm,
  simplifyFraction,
  type BaseAnswerRecord,
} from './fraction-kpk-grade5';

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

describe('fraction-kpk-grade5 engine', () => {
  it('helper matematika eksak dan pemformat bekerja akurat', () => {
    expect(gcd(8, 12)).toBe(4);
    expect(gcd(15, 25)).toBe(5);
    expect(lcm(4, 6)).toBe(12);
    expect(lcm(6, 8)).toBe(24);
    expect(getFactors(12)).toEqual([1, 2, 3, 4, 6, 12]);
    expect(simplifyFraction(8, 12)).toEqual({ numerator: 2, denominator: 3 });

    expect(formatFraction(3, 4)).toBe('3/4');
    expect(formatDecimalHundredths(75)).toBe('0,75');
    expect(formatDecimalHundredths(50)).toBe('0,5');
    expect(formatDecimalHundredths(120)).toBe('1,2');
    expect(formatDecimalHundredths(100)).toBe('1');
    expect(formatDecimalHundredths(5)).toBe('0,05');
    expect(formatPercent(25)).toBe('25%');
    expect(formatRupiah(10000)).toBe('Rp10.000');
  });

  for (const level of GRADE5_LEVELS) {
    it(`menghasilkan 200 soal valid untuk level ${level.id}`, () => {
      const rng = makeSeededRng(5050 + level.id.length * 197);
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

        if (q.kind === 'kpk') {
          expect(q.kpk).toBe(lcm(q.a, q.b));
          expect(q.answerValue).toBe(String(q.kpk));
        }

        if (q.kind === 'fpb') {
          expect(q.fpb).toBe(gcd(q.a, q.b));
          expect(q.fpb).toBeGreaterThanOrEqual(2);
          expect(q.answerValue).toBe(String(q.fpb));
        }

        if (q.kind === 'frac_equiv') {
          expect(q.baseNum * q.targetDen).toBe(q.targetNum * q.baseDen);
          const expected = q.missingPart === 'numerator' ? q.targetNum : q.targetDen;
          expect(q.answerValue).toBe(String(expected));
        }

        if (q.kind === 'frac_simplify') {
          const simple = simplifyFraction(q.rawNum, q.rawDen);
          expect(q.simpleNum).toBe(simple.numerator);
          expect(q.simpleDen).toBe(simple.denominator);
          expect(gcd(q.simpleNum, q.simpleDen)).toBe(1);
          expect(q.answerValue).toBe(formatFraction(simple.numerator, simple.denominator));
        }

        if (q.kind === 'frac_diff_op') {
          expect(q.leftDen).not.toBe(q.rightDen);
          expect(q.commonDen).toBe(lcm(q.leftDen, q.rightDen));
          expect(q.commonDen).toBeLessThanOrEqual(12);
          const rawRes = q.operator === '+' ? q.leftScaled + q.rightScaled : q.leftScaled - q.rightScaled;
          expect(rawRes).toBeGreaterThan(0);
          expect(rawRes).toBeLessThan(q.commonDen);
          const simple = simplifyFraction(rawRes, q.commonDen);
          expect(q.answerValue).toBe(formatFraction(simple.numerator, simple.denominator));

          // Pastikan tidak ada dua pilihan ekuivalen secara rasional
          const parsed = q.choices.map((c) => c.value.split('/').map(Number));
          for (let a = 0; a < parsed.length; a += 1) {
            for (let b = a + 1; b < parsed.length; b += 1) {
              expect(parsed[a][0] * parsed[b][1]).not.toBe(parsed[b][0] * parsed[a][1]);
            }
          }
        }

        if (q.kind === 'decimal_convert') {
          expect(q.numerator * 100).toBe(q.hundredths * q.denominator);
          expect(q.answerValue).toBe(String(q.hundredths));
          expect(q.answerLabel).toBe(formatDecimalHundredths(q.hundredths));
        }

        if (q.kind === 'decimal_arith') {
          const expected =
            q.operator === '+'
              ? q.leftHundredths + q.rightHundredths
              : q.leftHundredths - q.rightHundredths;
          expect(expected).toBeGreaterThan(0);
          expect(q.resultHundredths).toBe(expected);
          expect(q.answerValue).toBe(String(expected));
          expect(q.answerLabel).toBe(formatDecimalHundredths(expected));
        }

        if (q.kind === 'percent_grid') {
          expect(q.percent).toBeGreaterThanOrEqual(5);
          expect(q.percent).toBeLessThanOrEqual(95);
          expect(q.answerValue).toBe(String(q.percent));
          expect(q.answerLabel).toBe(formatPercent(q.percent));
          if (q.sourceFraction) {
            expect(q.sourceFraction.numerator * 100).toBe(q.percent * q.sourceFraction.denominator);
          }
        }

        if (q.kind === 'percent_value') {
          expect((q.baseValue * q.percent) % 100).toBe(0);
          expect(q.resultValue).toBe((q.baseValue * q.percent) / 100);
          expect(q.answerValue).toBe(String(q.resultValue));
        }
      }
    });
  }

  it('generateQuestionDeck menghasilkan 30 soal campuran tanpa duplikasi berurutan', () => {
    const rng = makeSeededRng(5252);
    const deck = generateQuestionDeck('mixed_grade5', 30, undefined, 1, rng);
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
      { name: 'Hafizh', records: [makeRecord(true, 20)], maxStreak: 1 },
      { name: 'Maryam', records: [makeRecord(true, 10)], maxStreak: 1 },
      2
    );
    expect(duel.winner).toBe(2);
    expect(duel.reason).toBe('race_finish');
  });
});
