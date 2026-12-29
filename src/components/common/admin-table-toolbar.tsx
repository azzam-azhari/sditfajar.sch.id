'use client';

import * as React from 'react';
import { SearchInput } from '@/components/common/search-input';
import { cn } from '@/lib/utils';

export interface AdminTableToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  searchAriaLabel: string;
  filters?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export function AdminTableToolbar({
  search,
  onSearchChange,
  searchPlaceholder,
  searchAriaLabel,
  filters,
  actions,
  className,
}: AdminTableToolbarProps) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <SearchInput
        containerClassName="order-1 w-full sm:flex-1 sm:min-w-[220px] xl:flex-none xl:w-72"
        placeholder={searchPlaceholder}
        value={search}
        onValueChange={onSearchChange}
        aria-label={searchAriaLabel}
      />

      {filters && (
        <div className="order-2 flex w-full flex-wrap items-center gap-2 sm:order-3 xl:order-2 xl:w-auto">
          {filters}
        </div>
      )}

      {actions && (
        <div className="order-3 flex w-full items-center gap-2 sm:order-2 sm:w-auto sm:ml-auto xl:order-3">
          {actions}
        </div>
      )}
    </div>
  );
}
