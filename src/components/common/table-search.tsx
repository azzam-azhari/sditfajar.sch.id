'use client';

import * as React from 'react';
import { debounce, parseAsString, useQueryStates } from 'nuqs';
import { SearchInput } from '@/components/common/search-input';

interface TableSearchProps {
  /** Nilai ?q= saat ini dari server. */
  defaultValue: string;
  placeholder: string;
}

/** Kotak pencarian server-side lewat ?q= (reset ke halaman 1, render ulang di server). */
export function TableSearch({ defaultValue, placeholder }: TableSearchProps) {
  const [value, setValue] = React.useState(defaultValue);
  const [, setQuery] = useQueryStates(
    { q: parseAsString, page: parseAsString },
    { history: 'replace', shallow: false }
  );

  return (
    <SearchInput
      containerClassName="w-full sm:max-w-xs"
      aria-label={placeholder}
      placeholder={placeholder}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        setQuery({ q: next || null, page: null }, { limitUrlUpdates: debounce(300) });
      }}
      onClear={() => {
        setValue('');
        setQuery({ q: null, page: null });
      }}
    />
  );
}
