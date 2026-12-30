import { describe, expect, it } from 'vitest';
import {
  GRADE4_LEVELS,
  calculatePointsForCorrect,
  calculateResultSummary,
  classifyAngle,
  determineDuelWinner,
  formatDegree,
  formatMeasure,
  generateQuestion,
  generateQuestionDeck,
  getAngleCategoryLabel,
  polarToCartesian,
  type BaseAnswerRecord,
} from './geometry-angle-grade4';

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

describe('geometry-angle-grade4 engine', () => {
  it('helper sudut, satuan, dan polarToCartesian bekerja akurat', () => {
    expect(classifyAngle(35)).toBe('lancip');
    expect(classifyAngle(90)).toBe('siku');
    expect(classifyAngle(135)).toBe('tumpul');
    expect(classifyAngle(180)).toBe('lurus');

    expect(getAngleCategoryLabel('lancip')).toBe('Sudut Lancip');
    expect(getAngleCategoryLabel('siku')).toBe('Sudut Siku-siku');
    expect(getAngleCategoryLabel('tumpul')).toBe('Sudut Tumpul');
    expect(getAngleCategoryLabel('lurus')).toBe('Sudut Lurus');

    expect(formatMeasure(24, 'm')).toBe('24 m');
    expect(formatMeasure(24, 'm', true)).toBe('24 m²');
    expect(formatMeasure(18, 'cm', false)).toBe('18 cm');
    expect(formatMeasure(18, 'cm', true)).toBe('18 cm²');
    expect(formatDegree(120)).toBe('120°');

    const p0 = polarToCartesian(100, 100, 50, 0);
    expect(p0.x).toBeCloseTo(150, 5);
    expect(p0.y).toBeCloseTo(100, 5);

    const p90 = polarToCartesian(100, 100, 50, 90);
    expect(p90.x).toBeCloseTo(100, 5);
    expect(p90.y).toBeCloseTo(50, 5);

    const p180 = polarToCartesian(100, 100, 50, 180);
    expect(p180.x).toBeCloseTo(50, 5);
    expect(p180.y).toBeCloseTo(100, 5);
  });

  for (const level of GRADE4_LEVELS) {
    it(`menghasilkan 200 soal valid untuk level ${level.id}`, () => {
      const rng = makeSeededRng(4040 + level.id.length * 173);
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

        if (q.kind === 'perimeter_rect') {
          expect(q.width).toBeGreaterThanOrEqual(3);
          expect(q.height).toBeGreaterThanOrEqual(2);
          if (q.isSquare) expect(q.width).toBe(q.height);
          else expect(q.width).not.toBe(q.height);
          expect(q.answerValue).toBe(String(2 * (q.width + q.height)));
          expect(q.answerLabel).toBe(formatMeasure(2 * (q.width + q.height), q.unit, false));
          for (const c of q.choices) {
            expect(Number(c.value)).toBeGreaterThanOrEqual(4);
          }
        }

        if (q.kind === 'area_grid') {
          expect(q.width).toBeGreaterThanOrEqual(2);
          expect(q.height).toBeGreaterThanOrEqual(2);
          if (q.isSquare) expect(q.width).toBe(q.height);
          else expect(q.width).not.toBe(q.height);
          expect(q.answerValue).toBe(String(q.width * q.height));
          expect(q.answerLabel).toBe(formatMeasure(q.width * q.height, q.unit, true));
          for (const c of q.choices) {
            expect(Number(c.value)).toBeGreaterThanOrEqual(1);
          }
        }

        if (q.kind === 'angle_type') {
          expect(q.category).toBe(classifyAngle(q.degrees));
          expect(q.answerValue).toBe(q.category);
          expect(q.answerLabel).toBe(getAngleCategoryLabel(q.category));
        }

        if (q.kind === 'angle_measure') {
          expect(q.degrees).toBeGreaterThanOrEqual(20);
          expect(q.degrees).toBeLessThanOrEqual(160);
          expect(q.category).toBe(classifyAngle(q.degrees));
          expect(q.answerValue).toBe(String(q.degrees));
          expect(q.answerLabel).toBe(formatDegree(q.degrees));
          for (const c of q.choices) {
            const val = Number(c.value);
            expect(val).toBeGreaterThanOrEqual(10);
            expect(val).toBeLessThanOrEqual(170);
          }
          if (q.degrees !== 90) {
            expect(q.choices.some((c) => Number(c.value) === 180 - q.degrees)).toBe(true);
          }
        }

        if (q.kind === 'missing_side') {
          expect(q.width).not.toBe(q.height);
          const expectedKnown =
            q.knownMetric === 'area' ? q.width * q.height : 2 * (q.width + q.height);
          const expectedMissing = q.missingAxis === 'width' ? q.width : q.height;
          expect(q.knownValue).toBe(expectedKnown);
          expect(q.answerValue).toBe(String(expectedMissing));
          expect(q.answerLabel).toBe(formatMeasure(expectedMissing, q.unit, false));
          for (const c of q.choices) {
            expect(Number(c.value)).toBeGreaterThanOrEqual(1);
          }
        }

        if (q.kind === 'composite_l') {
          expect(q.outerWidth).toBeGreaterThanOrEqual(5);
          expect(q.outerHeight).toBeGreaterThanOrEqual(4);
          expect(q.topWidth).toBeGreaterThanOrEqual(2);
          expect(q.topWidth).toBeLessThanOrEqual(q.outerWidth - 2);
          expect(q.bottomHeight).toBeGreaterThanOrEqual(2);
          expect(q.bottomHeight).toBeLessThanOrEqual(q.outerHeight - 2);

          const expectedArea =
            q.topWidth * (q.outerHeight - q.bottomHeight) + q.outerWidth * q.bottomHeight;
          expect(q.answerValue).toBe(String(expectedArea));
          expect(q.answerLabel).toBe(formatMeasure(expectedArea, q.unit, true));
          expect(expectedArea).toBeLessThan(q.outerWidth * q.outerHeight);
          for (const c of q.choices) {
            expect(Number(c.value)).toBeGreaterThanOrEqual(4);
          }
        }
      }
    });
  }

  it('generateQuestionDeck menghasilkan 30 soal campuran tanpa duplikasi berurutan', () => {
    const rng = makeSeededRng(4244);
    const deck = generateQuestionDeck('mixed_grade4', 30, undefined, 1, rng);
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
      { name: 'Zaid', records: [makeRecord(true, 20)], maxStreak: 1 },
      { name: 'Aisyah', records: [makeRecord(true, 10)], maxStreak: 1 },
      1
    );
    expect(duel.winner).toBe(1);
    expect(duel.reason).toBe('race_finish');
  });
});
