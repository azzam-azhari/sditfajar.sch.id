import { describe, expect, it } from 'vitest';
import {
  CLOCK_CANTEEN_LEVELS,
  addMinutesToClock,
  calculateClockAngles,
  calculatePointsForCorrect,
  calculateResultSummary,
  determineDuelWinner,
  formatClockTime,
  formatRupiah,
  generateQuestion,
  generateQuestionDeck,
  type BaseAnswerRecord,
} from './clock-canteen-grade2';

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

describe('clock-canteen-grade2 engine', () => {
  it('formatClockTime dan formatRupiah bekerja deterministik', () => {
    expect(formatClockTime(7, 0)).toBe('07.00');
    expect(formatClockTime(7, 30)).toBe('07.30');
    expect(formatClockTime(12, 15)).toBe('12.15');
    expect(formatClockTime(0, 45)).toBe('12.45');

    expect(formatRupiah(500)).toBe('Rp500');
    expect(formatRupiah(1000)).toBe('Rp1.000');
    expect(formatRupiah(4500)).toBe('Rp4.500');
    expect(formatRupiah(12500)).toBe('Rp12.500');
  });

  it('calculateClockAngles menghitung sudut jarum jam proporsional', () => {
    expect(calculateClockAngles(12, 0)).toEqual({ hourAngle: 0, minuteAngle: 0 });
    expect(calculateClockAngles(7, 30)).toEqual({ hourAngle: 225, minuteAngle: 180 });
    expect(calculateClockAngles(3, 15)).toEqual({ hourAngle: 97.5, minuteAngle: 90 });
    expect(calculateClockAngles(9, 45)).toEqual({ hourAngle: 292.5, minuteAngle: 270 });
  });

  it('addMinutesToClock memutar melewati pukul 12.00 dengan benar', () => {
    expect(addMinutesToClock(11, 30, 30)).toEqual({ hour: 12, minute: 0 });
    expect(addMinutesToClock(11, 0, 120)).toEqual({ hour: 1, minute: 0 });
    expect(addMinutesToClock(12, 30, 30)).toEqual({ hour: 1, minute: 0 });
    expect(addMinutesToClock(10, 0, 180)).toEqual({ hour: 1, minute: 0 });
    expect(addMinutesToClock(12, 0, 30)).toEqual({ hour: 12, minute: 30 });
  });

  for (const level of CLOCK_CANTEEN_LEVELS) {
    it(`menghasilkan 200 soal valid untuk level ${level.id}`, () => {
      const rng = makeSeededRng(2026 + level.id.length * 131);
      let prevKey: string | undefined;

      for (let i = 0; i < 200; i += 1) {
        const q = generateQuestion(level.id, prevKey, i, rng);

        expect(q.choices).toHaveLength(4);
        expect(new Set(q.choices.map((c) => c.value)).size).toBe(4);
        expect(new Set(q.choices.map((c) => c.label)).size).toBe(4);
        expect(q.choices.some((c) => c.value === q.answerValue)).toBe(true);
        expect(q.explanation.trim().length).toBeGreaterThan(0);
        expect(q.shortSummary.trim().length).toBeGreaterThan(0);

        if (prevKey) {
          expect(q.key).not.toBe(prevKey);
        }
        prevKey = q.key;

        if (q.kind === 'clock') {
          expect(q.hour).toBeGreaterThanOrEqual(1);
          expect(q.hour).toBeLessThanOrEqual(12);
          if (level.id === 'clock_exact') {
            expect(q.minute).toBe(0);
          } else {
            expect([0, 15, 30, 45]).toContain(q.minute);
          }
          expect(q.answerValue).toBe(formatClockTime(q.hour, q.minute));
          expect(q.isMoneyQuestion).toBe(false);
        }

        if (q.kind === 'clock_duration') {
          expect(q.hour).toBeGreaterThanOrEqual(1);
          expect(q.hour).toBeLessThanOrEqual(12);
          expect([0, 30]).toContain(q.minute);
          const expected = addMinutesToClock(q.hour, q.minute, q.deltaMinutes);
          expect(q.endHour).toBe(expected.hour);
          expect(q.endMinute).toBe(expected.minute);
          expect(q.answerValue).toBe(formatClockTime(expected.hour, expected.minute));
          expect(q.isMoneyQuestion).toBe(false);
        }

        if (q.kind === 'money_count') {
          expect(q.denominations.length).toBeGreaterThanOrEqual(2);
          expect(q.denominations.length).toBeLessThanOrEqual(4);
          for (let d = 1; d < q.denominations.length; d += 1) {
            expect(q.denominations[d - 1].value).toBeGreaterThanOrEqual(q.denominations[d].value);
          }
          const sum = q.denominations.reduce((acc, d) => acc + d.value, 0);
          expect(sum).toBeGreaterThanOrEqual(1500);
          expect(sum).toBeLessThanOrEqual(15000);
          expect(sum % 500).toBe(0);
          expect(q.answerValue).toBe(String(sum));
          expect(q.answerLabel).toBe(formatRupiah(sum));
          expect(q.isMoneyQuestion).toBe(true);
        }

        if (q.kind === 'canteen_total') {
          expect(q.items[0].id).not.toBe(q.items[1].id);
          const sum = q.items[0].price + q.items[1].price;
          expect(sum).toBeLessThanOrEqual(15000);
          expect(q.answerValue).toBe(String(sum));
          expect(q.answerLabel).toBe(formatRupiah(sum));
          expect(q.isMoneyQuestion).toBe(true);
        }

        if (q.kind === 'canteen_change') {
          const paid = q.paidDenomination.value;
          expect(paid).toBeGreaterThan(q.item.price);
          const change = paid - q.item.price;
          expect(change).toBeGreaterThanOrEqual(500);
          expect(q.answerValue).toBe(String(change));
          expect(q.answerLabel).toBe(formatRupiah(change));
          for (const choice of q.choices) {
            const numeric = Number(choice.value);
            expect(numeric).toBeGreaterThanOrEqual(500);
            expect(numeric).toBeLessThan(paid);
            expect(numeric % 500).toBe(0);
          }
          expect(q.isMoneyQuestion).toBe(true);
        }
      }
    });
  }

  it('generateQuestionDeck menghasilkan 30 soal tanpa duplikasi berurutan', () => {
    const rng = makeSeededRng(999);
    const deck = generateQuestionDeck('mixed_grade2', 30, undefined, 1, rng);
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

    const race = determineDuelWinner(
      { name: 'Aisyah', records: [makeRecord(true, 20)], maxStreak: 1 },
      { name: 'Budi', records: [makeRecord(true, 10)], maxStreak: 1 },
      2
    );
    expect(race.winner).toBe(2);
    expect(race.reason).toBe('race_finish');

    const draw = determineDuelWinner(
      { name: 'Aisyah', records: [makeRecord(true, 10)], maxStreak: 1 },
      { name: 'Budi', records: [makeRecord(true, 10)], maxStreak: 1 },
      null
    );
    expect(draw.winner).toBe('draw');
    expect(draw.reason).toBe('draw');
  });
});
