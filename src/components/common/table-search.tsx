'use client';

import * as React from 'react';
import { debounce, parseAsString, useQueryStates } from 'nuqs';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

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
    <div className="relative w-full sm:max-w-xs">
      <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
      <Input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setQuery({ q: e.target.value || null, page: null }, { limitUrlUpdates: debounce(300) });
        }}
        className="pl-8 text-xs h-9"
      />
    </div>
  );
}
