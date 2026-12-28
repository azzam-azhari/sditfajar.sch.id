import { describe, expect, it } from 'vitest';
import { DEFAULT_USER_PAGE_SIZE, parseUserPageSize } from './user-pagination';

describe('parseUserPageSize', () => {
  it.each([
    ['10', 10],
    ['25', 25],
    ['50', 50],
    ['100', 100],
    ['250', 250],
    [' 50 ', 50],
  ])('parses valid option %j as %d', (input, expected) => {
    expect(parseUserPageSize(input)).toBe(expected);
  });

  it.each([
    undefined,
    '',
    '   ',
    'abc',
    '25px',
    '-10',
    '0',
    '20',
    '500',
    '9999',
  ])('falls back to default (25) for invalid input %j', (input) => {
    expect(parseUserPageSize(input)).toBe(DEFAULT_USER_PAGE_SIZE);
  });
});
