'use client';

import * as React from 'react';
import { parseAsInteger, useQueryStates } from 'nuqs';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGE_SIZE_OPTIONS,
  clampPage,
  getPaginationMeta,
  parsePageSize,
} from '@/lib/pagination';
import { cn } from '@/lib/utils';

export interface DataTablePaginationProps {
  page: number;
  pageSize: number;
  total: number;
  pageSizeOptions?: readonly number[];
  defaultPageSize?: number;
  showPageSizeSelector?: boolean;
  itemLabel?: string;
  disabled?: boolean;
  className?: string;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageParam?: string;
  limitParam?: string;
  urlHistory?: 'replace' | 'push';
}

interface DataTablePaginationViewProps {
  page: number;
  pageSize: number;
  total: number;
  pageSizeOptions: readonly number[];
  showPageSizeSelector: boolean;
  itemLabel: string;
  disabled: boolean;
  className?: string;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
}

export function DataTablePagination(props: DataTablePaginationProps) {
  if (props.onPageChange) {
    const pageSizeOptions = props.pageSizeOptions ?? DEFAULT_PAGE_SIZE_OPTIONS;
    const shouldShowPageSize =
      props.showPageSizeSelector ?? Boolean(props.onPageSizeChange);
    return (
      <DataTablePaginationView
        page={props.page}
        pageSize={props.pageSize}
        total={props.total}
        pageSizeOptions={pageSizeOptions}
        showPageSizeSelector={shouldShowPageSize}
        itemLabel={props.itemLabel ?? 'data'}
        disabled={props.disabled ?? false}
        className={props.className}
        onPageChange={props.onPageChange}
        onPageSizeChange={props.onPageSizeChange}
      />
    );
  }

  return <UrlDataTablePagination {...props} />;
}

function UrlDataTablePagination({
  page,
  pageSize,
  total,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  defaultPageSize,
  showPageSizeSelector = true,
  itemLabel = 'data',
  disabled,
  className,
  onPageSizeChange,
  pageParam = 'page',
  limitParam = 'limit',
  urlHistory = 'replace',
}: DataTablePaginationProps) {
  const [isPending, startTransition] = React.useTransition();
  const [, setQuery] = useQueryStates(
    { page: parseAsInteger, limit: parseAsInteger },
    {
      urlKeys: { page: pageParam, limit: limitParam },
      history: urlHistory,
      shallow: false,
      startTransition,
    }
  );

  const resolvedDefaultSize = parsePageSize(
    defaultPageSize ?? DEFAULT_PAGE_SIZE,
    pageSizeOptions,
    pageSizeOptions[0] ?? DEFAULT_PAGE_SIZE
  );

  const handlePageChange = (nextPage: number) => {
    const clamped = clampPage(nextPage, total, pageSize);
    setQuery({ page: clamped <= 1 ? null : clamped });
  };

  const handlePageSizeChange = (nextSize: number) => {
    if (onPageSizeChange) {
      onPageSizeChange(nextSize);
      return;
    }
    const valid = parsePageSize(nextSize, pageSizeOptions, resolvedDefaultSize);
    setQuery({
      limit: valid === resolvedDefaultSize ? null : valid,
      page: null,
    });
  };

  return (
    <DataTablePaginationView
      page={page}
      pageSize={pageSize}
      total={total}
      pageSizeOptions={pageSizeOptions}
      showPageSizeSelector={showPageSizeSelector}
      itemLabel={itemLabel}
      disabled={disabled ?? isPending}
      className={className}
      onPageChange={handlePageChange}
      onPageSizeChange={handlePageSizeChange}
    />
  );
}

function DataTablePaginationView({
  page,
  pageSize,
  total,
  pageSizeOptions,
  showPageSizeSelector,
  itemLabel,
  disabled,
  className,
  onPageChange,
  onPageSizeChange,
}: DataTablePaginationViewProps) {
  const meta = getPaginationMeta({ page, pageSize, total });
  const canShowSelector = showPageSizeSelector && Boolean(onPageSizeChange);

  return (
    <div className={cn('@container w-full', className)}>
      <div
        className={cn(
          'grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2.5 @[680px]:flex @[680px]:items-center @[680px]:justify-between @[680px]:gap-4 @[800px]:gap-6',
          canShowSelector && '@[460px]:grid-cols-[auto_1fr_auto]'
        )}
      >
        <div
          className={cn(
            'order-1 min-w-0 text-xs text-muted-foreground tabular-nums @[680px]:col-span-1 @[680px]:flex-1',
            canShowSelector && '@[460px]:col-span-3'
          )}
        >
          Menampilkan {meta.from}–{meta.to} dari {meta.total} {itemLabel}.
        </div>

        {canShowSelector && (
          <div className="order-3 flex items-center gap-1.5 @[460px]:order-2 @[460px]:gap-2">
            <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
              <span className="@[340px]:hidden">Baris</span>
              <span className="hidden @[340px]:inline">Baris per halaman</span>
            </span>
            <Select
              value={String(meta.pageSize)}
              onValueChange={(value) => onPageSizeChange?.(Number(value))}
              disabled={disabled}
            >
              <SelectTrigger
                aria-label="Baris per halaman"
                className="h-8 w-[64px] text-xs @[460px]:w-[70px]"
              >
                <SelectValue placeholder={String(meta.pageSize)} />
              </SelectTrigger>
              <SelectContent side="top" className="min-w-[70px]">
                {pageSizeOptions.map((size) => (
                  <SelectItem key={size} value={String(size)} className="text-xs">
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div
          className={cn(
            'order-2 justify-self-end text-xs font-medium text-foreground tabular-nums whitespace-nowrap',
            canShowSelector && '@[460px]:order-3 @[460px]:justify-self-center'
          )}
        >
          Halaman {meta.page} dari {meta.totalPages}
        </div>

        <div
          className={cn(
            'order-4 flex items-center justify-end',
            !canShowSelector && 'col-span-2 @[680px]:col-span-1'
          )}
        >
          <ButtonGroup aria-label="Navigasi halaman">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => onPageChange(1)}
              disabled={disabled || !meta.canPrevious}
              aria-label="Ke halaman pertama"
            >
              <span className="sr-only">Ke halaman pertama</span>
              <ChevronsLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => onPageChange(meta.page - 1)}
              disabled={disabled || !meta.canPrevious}
              aria-label="Ke halaman sebelumnya"
            >
              <span className="sr-only">Ke halaman sebelumnya</span>
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => onPageChange(meta.page + 1)}
              disabled={disabled || !meta.canNext}
              aria-label="Ke halaman berikutnya"
            >
              <span className="sr-only">Ke halaman berikutnya</span>
              <ChevronRight className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => onPageChange(meta.totalPages)}
              disabled={disabled || !meta.canNext}
              aria-label="Ke halaman terakhir"
            >
              <span className="sr-only">Ke halaman terakhir</span>
              <ChevronsRight className="size-4" />
            </Button>
          </ButtonGroup>
        </div>
      </div>
    </div>
  );
}
