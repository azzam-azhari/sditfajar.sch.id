import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGE_SIZE_OPTIONS,
  parsePageSize,
  type DefaultPageSize,
} from '@/lib/pagination';

export const USER_PAGE_SIZE_OPTIONS = DEFAULT_PAGE_SIZE_OPTIONS;
export type UserPageSize = DefaultPageSize;
export const DEFAULT_USER_PAGE_SIZE: UserPageSize = DEFAULT_PAGE_SIZE;

/**
 * Parse query param `?limit=` menjadi salah satu opsi valid (`10 | 25 | 50 | 100`).
 * Nilai kosong, non-numerik, atau di luar daftar fallback ke default `10`.
 */
export function parseUserPageSize(raw: string | undefined): UserPageSize {
  return parsePageSize(raw, USER_PAGE_SIZE_OPTIONS, DEFAULT_USER_PAGE_SIZE);
}
