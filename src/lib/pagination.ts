export const DEFAULT_PAGE_SIZE = 10;
export const DEFAULT_PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
export type DefaultPageSize = (typeof DEFAULT_PAGE_SIZE_OPTIONS)[number];

/** Parse nomor halaman dari query param atau angka ke integer >= 1 (fallback `1`). */
export function parsePage(raw: string | number | null | undefined): number {
  if (typeof raw === 'number') {
    return Number.isInteger(raw) && raw >= 1 ? raw : 1;
  }
  if (typeof raw !== 'string') return 1;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return 1;
  const parsed = Number.parseInt(trimmed, 10);
  return parsed >= 1 ? parsed : 1;
}

/**
 * Parse ukuran halaman terhadap daftar opsi yang diizinkan.
 * Nilai kosong, non-numerik, atau di luar daftar fallback ke `defaultSize`.
 */
export function parsePageSize<
  T extends readonly number[] = typeof DEFAULT_PAGE_SIZE_OPTIONS,
>(
  raw: string | number | null | undefined,
  options: T = DEFAULT_PAGE_SIZE_OPTIONS as unknown as T,
  defaultSize: T[number] = (
    (options as readonly number[]).includes(DEFAULT_PAGE_SIZE)
      ? DEFAULT_PAGE_SIZE
      : options[0]
  ) as T[number]
): T[number] {
  if (raw === null || raw === undefined) return defaultSize;
  let parsed: number;
  if (typeof raw === 'number') {
    parsed = raw;
  } else {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) return defaultSize;
    parsed = Number(trimmed);
  }
  return (options as readonly number[]).includes(parsed)
    ? (parsed as T[number])
    : defaultSize;
}

/** Batasi nomor halaman ke rentang valid `1..totalPages`. */
export function clampPage(page: number, total: number, pageSize: number): number {
  const safeSize = Math.max(1, pageSize);
  const safeTotal = Math.max(0, total);
  const totalPages = Math.max(1, Math.ceil(safeTotal / safeSize));
  const safePage = Math.trunc(page) || 1;
  return Math.min(Math.max(1, safePage), totalPages);
}

/** Rentang 0-based inklusif `{ from, to }` siap pakai untuk `.range(from, to)` Supabase. */
export function getPaginationRange(
  page: number,
  pageSize: number
): { from: number; to: number } {
  const safePage = parsePage(page);
  const safeSize = Math.max(1, pageSize);
  const from = (safePage - 1) * safeSize;
  return { from, to: from + safeSize - 1 };
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  from: number;
  to: number;
  canPrevious: boolean;
  canNext: boolean;
}

/** Hitung metadata paginasi 1-based untuk tampilan UI. */
export function getPaginationMeta({
  page,
  pageSize,
  total,
}: {
  page: number;
  pageSize: number;
  total: number;
}): PaginationMeta {
  const safeSize = Math.max(1, pageSize);
  const safeTotal = Math.max(0, total);
  const totalPages = Math.max(1, Math.ceil(safeTotal / safeSize));
  const safePage = clampPage(page, safeTotal, safeSize);
  const from = safeTotal === 0 ? 0 : (safePage - 1) * safeSize + 1;
  const to = Math.min(safeTotal, safePage * safeSize);

  return {
    page: safePage,
    pageSize: safeSize,
    total: safeTotal,
    totalPages,
    from,
    to,
    canPrevious: safePage > 1,
    canNext: safePage < totalPages,
  };
}

/** Potong array client-side sesuai halaman aktif (otomatis di-clamp). */
export function paginateItems<T>(
  items: readonly T[],
  page: number,
  pageSize: number
): T[] {
  const safePage = clampPage(page, items.length, pageSize);
  const { from, to } = getPaginationRange(safePage, pageSize);
  return items.slice(from, to + 1);
}
