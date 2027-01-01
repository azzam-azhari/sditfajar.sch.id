'use client';

import type { ReactNode } from 'react';
import { parseAsInteger, useQueryState } from 'nuqs';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';

interface TablePaginationProps {
  page: number;
  pageSize: number;
  total: number;
  pageSizeSelector?: ReactNode;
}

/** Pagination server-side lewat ?page= (render ulang di server). */
export function TablePagination({ page, pageSize, total, pageSizeSelector }: TablePaginationProps) {
  const [, setPage] = useQueryState('page', parseAsInteger.withDefault(1).withOptions({ shallow: false }));
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const go = (target: number) => setPage(target <= 1 ? null : target);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
      <div>
        Menampilkan <strong className="font-mono text-foreground">{from}–{to}</strong> dari{' '}
        <strong className="font-mono text-foreground">{total}</strong> data · Halaman{' '}
        <strong className="font-mono text-foreground">{page}</strong> dari{' '}
        <strong className="font-mono text-foreground">{totalPages}</strong>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {pageSizeSelector}
        <ButtonGroup aria-label="Navigasi halaman">
          <Button variant="outline" size="sm" className="h-8 gap-1 px-3 text-xs" disabled={page <= 1} onClick={() => go(page - 1)}>
            <ChevronLeft className="size-3.5" />
            Sebelumnya
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1 px-3 text-xs"
            disabled={page >= totalPages}
            onClick={() => go(page + 1)}
          >
            Selanjutnya
            <ChevronRight className="size-3.5" />
          </Button>
        </ButtonGroup>
      </div>
    </div>
  );
}
