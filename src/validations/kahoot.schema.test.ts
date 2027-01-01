import { describe, expect, it } from 'vitest';
import {
  createKahootSessionSchema,
  kahootAnswerSchema,
  kahootJoinSchema,
  kahootPinSchema,
  kahootQuizSchema,
} from './kahoot.schema';

describe('kahoot schemas', () => {
  it('validates and strips non-digits in PIN', () => {
    expect(kahootPinSchema.parse('123 456')).toBe('123456');
    expect(kahootPinSchema.safeParse('12345').success).toBe(false);
  });

  it('validates a complete quiz payload', () => {
    const parsed = kahootQuizSchema.safeParse({
      title: 'Kuis Matematika Kelas 3',
      questions: [
        {
          id: 'q1',
          prompt: 'Berapa 5 × 6?',
          options: ['25', '30', '35', '40'],
          correct_index: 1,
          time_limit_sec: 15,
          points_mode: 'standard',
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects classroom_pick session without classroom_id', () => {
    const parsed = createKahootSessionSchema.safeParse({
      quiz_id: '550e8400-e29b-41d4-a716-446655440000',
      join_mode: 'classroom_pick',
    });
    expect(parsed.success).toBe(false);
  });

  it('validates join and answer payloads', () => {
    expect(
      kahootJoinSchema.safeParse({
        pin: '654321',
        nickname: 'Ahmad',
        avatarKey: 'rocket',
      }).success
    ).toBe(true);
    expect(
      kahootAnswerSchema.safeParse({
        sessionId: '550e8400-e29b-41d4-a716-446655440000',
        token: 'a'.repeat(32),
        questionIndex: 0,
        selectedOption: 2,
      }).success
    ).toBe(true);
    expect(
      kahootAnswerSchema.safeParse({
        sessionId: '550e8400-e29b-41d4-a716-446655440000',
        token: 'a'.repeat(32),
        questionIndex: 0,
        selectedOption: 4,
      }).success
    ).toBe(false);
  });
});
