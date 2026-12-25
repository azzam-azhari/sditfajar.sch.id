import { describe, expect, it } from 'vitest';
import {
  MATH_LEVELS,
  calculatePointsForCorrect,
  calculateResultSummary,
  generateChoices,
  generateQuestion,
  type AnswerRecord,
  type MathQuestion,
} from './math-grade1';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function makeRecord(isCorrect: boolean, pointsEarned: number, index: number): AnswerRecord {
  const question: MathQuestion = {
    id: `q-${index}`,
    key: `${index}+1`,
    a: index,
    b: 1,
    operator: '+',
    answer: index + 1,
    choices: [index, index + 1, index + 2, index + 3],
    theme: 'apple',
  };
  return {
    question,
    selectedAnswer: isCorrect ? question.answer : question.answer + 1,
    isCorrect,
    pointsEarned,
  };
}

describe('math-grade1 engine', () => {
  for (const level of MATH_LEVELS) {
    it(`menghasilkan 200 soal valid untuk level ${level.id}`, () => {
      const rng = makeSeededRng(12345 + level.id.length * 97);
      let prevKey: string | undefined;

      for (let i = 0; i < 200; i += 1) {
        const q = generateQuestion(level.id, prevKey, i, rng);

        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThanOrEqual(level.maxResult);

        const expected = q.operator === '+' ? q.a + q.b : q.a - q.b;
        expect(q.answer).toBe(expected);

        if (level.id === 'add_10' || level.id === 'sub_10') {
          expect(q.a).toBeLessThanOrEqual(10);
          expect(q.b).toBeLessThanOrEqual(10);
        } else {
          expect(q.a).toBeLessThanOrEqual(20);
          expect(q.b).toBeLessThanOrEqual(20);
        }

        expect(q.choices).toHaveLength(4);
        expect(new Set(q.choices).size).toBe(4);
        expect(q.choices.every((c) => Number.isInteger(c) && c >= 0)).toBe(true);
        expect(q.choices).toContain(q.answer);

        if (prevKey) {
          expect(q.key).not.toBe(prevKey);
        }
        prevKey = q.key;
      }
    });
  }

  it('generateChoices selalu menghasilkan 4 opsi unik >= 0 saat jawaban 0', () => {
    const rng = makeSeededRng(42);
    for (let i = 0; i < 50; i += 1) {
      const choices = generateChoices(0, 10, rng);
      expect(choices).toHaveLength(4);
      expect(new Set(choices).size).toBe(4);
      expect(choices.every((c) => c >= 0)).toBe(true);
      expect(choices).toContain(0);
    }
  });

  it('menghitung bonus streak dengan batas maksimum 20 poin per soal', () => {
    expect(calculatePointsForCorrect(1)).toBe(10);
    expect(calculatePointsForCorrect(2)).toBe(10);
    expect(calculatePointsForCorrect(3)).toBe(12);
    expect(calculatePointsForCorrect(5)).toBe(16);
    expect(calculatePointsForCorrect(7)).toBe(20);
    expect(calculatePointsForCorrect(10)).toBe(20);
  });

  it('menghitung ringkasan hasil untuk 0 jawaban, nilai sedang, dan nilai tinggi', () => {
    const empty = calculateResultSummary([], 0);
    expect(empty.totalAnswered).toBe(0);
    expect(empty.accuracy).toBe(0);
    expect(empty.stars).toBe(1);
    expect(empty.score).toBe(0);

    const mid = calculateResultSummary(
      [
        makeRecord(true, 10, 1),
        makeRecord(true, 10, 2),
        makeRecord(true, 12, 3),
        makeRecord(false, 0, 4),
        makeRecord(false, 0, 5),
      ],
      3
    );
    expect(mid.correctCount).toBe(3);
    expect(mid.wrongCount).toBe(2);
    expect(mid.accuracy).toBe(60);
    expect(mid.score).toBe(32);
    expect(mid.stars).toBe(2);

    const high = calculateResultSummary(
      [
        makeRecord(true, 10, 1),
        makeRecord(true, 10, 2),
        makeRecord(true, 12, 3),
        makeRecord(true, 14, 4),
        makeRecord(true, 16, 5),
        makeRecord(false, 0, 6),
      ],
      5
    );
    expect(high.correctCount).toBe(5);
    expect(high.accuracy).toBe(83);
    expect(high.score).toBe(62);
    expect(high.stars).toBe(3);
    expect(high.headline).toContain('MasyaAllah');
  });
});
