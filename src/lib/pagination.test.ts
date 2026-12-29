import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGE_SIZE_OPTIONS,
  clampPage,
  getPaginationMeta,
  getPaginationRange,
  paginateItems,
  parsePage,
  parsePageSize,
} from './pagination';

describe('pagination constants', () => {
  it('uses 10 as default page size and [10, 25, 50, 100] options', () => {
    expect(DEFAULT_PAGE_SIZE).toBe(10);
    expect(DEFAULT_PAGE_SIZE_OPTIONS).toEqual([10, 25, 50, 100]);
  });
});

describe('parsePage', () => {
  it.each([
    ['1', 1],
    ['3', 3],
    [' 12 ', 12],
    [5, 5],
  ])('parses valid page %j as %d', (input, expected) => {
    expect(parsePage(input)).toBe(expected);
  });

  it.each([
    undefined,
    null,
    '',
    '   ',
    '0',
    '-2',
    'abc',
    '2px',
    0,
    -1,
    1.5,
  ])('falls back to 1 for invalid page %j', (input) => {
    expect(parsePage(input)).toBe(1);
  });
});

describe('parsePageSize', () => {
  it.each([
    ['10', 10],
    ['25', 25],
    ['50', 50],
    ['100', 100],
    [' 50 ', 50],
    [25, 25],
  ])('parses valid option %j as %d', (input, expected) => {
    expect(parsePageSize(input)).toBe(expected);
  });

  it.each([
    undefined,
    null,
    '',
    '   ',
    'abc',
    '25px',
    '-10',
    '0',
    '20',
    '250',
    '500',
    0,
    250,
  ])('falls back to default (10) for invalid input %j', (input) => {
    expect(parsePageSize(input)).toBe(DEFAULT_PAGE_SIZE);
  });

  it('supports custom options and default size', () => {
    const opts = [5, 15, 30] as const;
    expect(parsePageSize('15', opts)).toBe(15);
    expect(parsePageSize('25', opts)).toBe(5);
    expect(parsePageSize('invalid', opts, 15)).toBe(15);
  });
});

describe('clampPage', () => {
  it('clamps page inside 1..totalPages', () => {
    expect(clampPage(0, 73, 10)).toBe(1);
    expect(clampPage(-5, 73, 10)).toBe(1);
    expect(clampPage(3, 73, 10)).toBe(3);
    expect(clampPage(99, 73, 10)).toBe(8);
    expect(clampPage(5, 0, 10)).toBe(1);
  });
});

describe('getPaginationRange', () => {
  it('computes 0-based inclusive range for Supabase .range()', () => {
    expect(getPaginationRange(1, 10)).toEqual({ from: 0, to: 9 });
    expect(getPaginationRange(2, 10)).toEqual({ from: 10, to: 19 });
    expect(getPaginationRange(0, 25)).toEqual({ from: 0, to: 24 });
  });
});

describe('getPaginationMeta', () => {
  it('handles normal first page', () => {
    expect(getPaginationMeta({ page: 1, pageSize: 10, total: 73 })).toEqual({
      page: 1,
      pageSize: 10,
      total: 73,
      totalPages: 8,
      from: 1,
      to: 10,
      canPrevious: false,
      canNext: true,
    });
  });

  it('handles partial last page', () => {
    expect(getPaginationMeta({ page: 8, pageSize: 10, total: 73 })).toEqual({
      page: 8,
      pageSize: 10,
      total: 73,
      totalPages: 8,
      from: 71,
      to: 73,
      canPrevious: true,
      canNext: false,
    });
  });

  it('handles empty total', () => {
    expect(getPaginationMeta({ page: 1, pageSize: 10, total: 0 })).toEqual({
      page: 1,
      pageSize: 10,
      total: 0,
      totalPages: 1,
      from: 0,
      to: 0,
      canPrevious: false,
      canNext: false,
    });
  });

  it('clamps out-of-range page', () => {
    expect(getPaginationMeta({ page: 10, pageSize: 10, total: 25 })).toEqual({
      page: 3,
      pageSize: 10,
      total: 25,
      totalPages: 3,
      from: 21,
      to: 25,
      canPrevious: true,
      canNext: false,
    });
  });
});

describe('paginateItems', () => {
  it('slices items according to page and pageSize with clamping', () => {
    const items = Array.from({ length: 23 }, (_, i) => i + 1);
    expect(paginateItems(items, 1, 10)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(paginateItems(items, 3, 10)).toEqual([21, 22, 23]);
    expect(paginateItems(items, 99, 10)).toEqual([21, 22, 23]);
    expect(paginateItems([], 2, 10)).toEqual([]);
  });
});
