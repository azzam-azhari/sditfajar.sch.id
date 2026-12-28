export const USER_PAGE_SIZE_OPTIONS = [10, 25, 50, 100, 250] as const;
export type UserPageSize = (typeof USER_PAGE_SIZE_OPTIONS)[number];
export const DEFAULT_USER_PAGE_SIZE: UserPageSize = 25;

/**
 * Parse query param `?limit=` menjadi salah satu opsi valid (`10 | 25 | 50 | 100 | 250`).
 * Nilai kosong, non-numerik, atau di luar daftar fallback ke default `25`.
 */
export function parseUserPageSize(raw: string | undefined): UserPageSize {
  if (!raw || !/^\d+$/.test(raw.trim())) return DEFAULT_USER_PAGE_SIZE;
  const parsed = Number(raw.trim());
  return (USER_PAGE_SIZE_OPTIONS as readonly number[]).includes(parsed)
    ? (parsed as UserPageSize)
    : DEFAULT_USER_PAGE_SIZE;
}
