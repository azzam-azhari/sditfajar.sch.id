'use client';

import * as React from 'react';
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGE_SIZE_OPTIONS,
  clampPage,
  paginateItems,
  parsePageSize,
} from '@/lib/pagination';

export interface UseTablePaginationOptions {
  defaultPageSize?: number;
  pageSizeOptions?: readonly number[];
}

export function useTablePagination<T>(
  items: readonly T[],
  options?: UseTablePaginationOptions
) {
  const pageSizeOptions = options?.pageSizeOptions ?? DEFAULT_PAGE_SIZE_OPTIONS;
  const initialPageSize = parsePageSize(
    options?.defaultPageSize ?? DEFAULT_PAGE_SIZE,
    pageSizeOptions,
    pageSizeOptions[0] ?? DEFAULT_PAGE_SIZE
  );
  const [page, setPageState] = React.useState(1);
  const [pageSize, setPageSizeState] = React.useState<number>(initialPageSize);

  const safePage = clampPage(page, items.length, pageSize);

  const paginatedItems = React.useMemo(
    () => paginateItems(items, safePage, pageSize),
    [items, safePage, pageSize]
  );

  const setPage = React.useCallback(
    (nextPage: number) => {
      setPageState(clampPage(nextPage, items.length, pageSize));
    },
    [items.length, pageSize]
  );

  const setPageSize = React.useCallback(
    (nextSize: number) => {
      const valid = parsePageSize(nextSize, pageSizeOptions, initialPageSize);
      setPageSizeState(valid);
      setPageState(1);
    },
    [pageSizeOptions, initialPageSize]
  );

  const resetPage = React.useCallback(() => {
    setPageState(1);
  }, []);

  return {
    page: safePage,
    pageSize,
    total: items.length,
    paginatedItems,
    setPage,
    setPageSize,
    resetPage,
    paginationProps: {
      page: safePage,
      pageSize,
      total: items.length,
      pageSizeOptions,
      onPageChange: setPage,
      onPageSizeChange: setPageSize,
    },
  };
}
