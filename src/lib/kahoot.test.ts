import { describe, expect, it } from 'vitest';
import {
  calculateKahootPoints,
  formatGamePin,
  generateGamePin,
  KAHOOT_AVATARS,
  KAHOOT_OPTIONS_STYLE,
  KAHOOT_TEMPLATES,
} from './kahoot';

describe('kahoot helpers', () => {
  it('gives 0 points and resets streak on wrong answer', () => {
    expect(
      calculateKahootPoints({
        isCorrect: false,
        responseMs: 1000,
        timeLimitSec: 20,
        pointsMode: 'double',
        previousStreak: 4,
      })
    ).toEqual({ points: 0, nextStreak: 0 });
  });

  it('awards faster answers higher base score between 500 and 1000', () => {
    const fast = calculateKahootPoints({
      isCorrect: true,
      responseMs: 0,
      timeLimitSec: 20,
      pointsMode: 'standard',
      previousStreak: 0,
    });
    const slow = calculateKahootPoints({
      isCorrect: true,
      responseMs: 20000,
      timeLimitSec: 20,
      pointsMode: 'standard',
      previousStreak: 0,
    });
    expect(fast).toEqual({ points: 1000, nextStreak: 1 });
    expect(slow).toEqual({ points: 500, nextStreak: 1 });
  });

  it('applies capped streak bonus and double points multiplier', () => {
    const streak2 = calculateKahootPoints({
      isCorrect: true,
      responseMs: 0,
      timeLimitSec: 20,
      pointsMode: 'standard',
      previousStreak: 1,
    });
    const streakCap = calculateKahootPoints({
      isCorrect: true,
      responseMs: 0,
      timeLimitSec: 20,
      pointsMode: 'double',
      previousStreak: 10,
    });
    expect(streak2).toEqual({ points: 1100, nextStreak: 2 });
    expect(streakCap).toEqual({ points: 2600, nextStreak: 11 });
  });

  it('generates and formats 6-digit PINs', () => {
    const pin = generateGamePin();
    expect(pin).toMatch(/^\d{6}$/);
    expect(formatGamePin('123456')).toBe('123 456');
    expect(formatGamePin('12 34-56')).toBe('123 456');
  });

  it('ships valid avatars, 4 option styles, and ready-to-play SDIT templates', () => {
    expect(KAHOOT_AVATARS).toHaveLength(10);
    expect(KAHOOT_OPTIONS_STYLE).toHaveLength(4);
    expect(KAHOOT_TEMPLATES.length).toBeGreaterThanOrEqual(3);
    for (const tpl of KAHOOT_TEMPLATES) {
      expect(tpl.quiz.questions.length).toBeGreaterThanOrEqual(5);
      for (const q of tpl.quiz.questions) {
        expect(q.options).toHaveLength(4);
        expect(q.correct_index).toBeGreaterThanOrEqual(0);
        expect(q.correct_index).toBeLessThanOrEqual(3);
      }
    }
  });
});
