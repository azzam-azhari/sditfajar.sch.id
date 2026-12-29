'use client';

import * as React from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type SearchInputSize = 'default' | 'sm' | 'xs';

const SIZE_STYLES: Record<
  SearchInputSize,
  {
    icon: string;
    input: string;
    inputWithClear: string;
    clearButton: string;
    clearIcon: string;
  }
> = {
  default: {
    icon: 'left-2.5 size-4',
    input: 'h-9 pl-8 text-xs',
    inputWithClear: 'pr-8',
    clearButton: 'right-1.5 p-1',
    clearIcon: 'size-3.5',
  },
  sm: {
    icon: 'left-2.5 size-3.5',
    input: 'h-8 pl-8 text-xs',
    inputWithClear: 'pr-7',
    clearButton: 'right-1.5 p-0.5',
    clearIcon: 'size-3.5',
  },
  xs: {
    icon: 'left-2 size-3',
    input: 'h-7 pl-6.5 text-xs',
    inputWithClear: 'pr-6.5',
    clearButton: 'right-1 p-0.5',
    clearIcon: 'size-3',
  },
};

export interface SearchInputProps
  extends Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'type' | 'size'> {
  value: string;
  onValueChange: (value: string) => void;
  /** Optional callback when the clear (X) button is clicked; defaults to onValueChange(''). */
  onClear?: () => void;
  size?: SearchInputSize;
  containerClassName?: string;
  clearAriaLabel?: string;
}

export function SearchInput({
  value,
  onValueChange,
  onClear,
  size = 'default',
  containerClassName,
  className,
  clearAriaLabel = 'Hapus pencarian',
  disabled,
  ...props
}: SearchInputProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const hasValue = value.length > 0;
  const styles = SIZE_STYLES[size];

  const handleClear = () => {
    if (onClear) {
      onClear();
    } else {
      onValueChange('');
    }
    inputRef.current?.focus();
  };

  return (
    <div className={cn('relative', containerClassName)}>
      <Search
        className={cn(
          'pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted-foreground',
          styles.icon
        )}
        aria-hidden="true"
      />
      <Input
        ref={inputRef}
        type="text"
        value={value}
        disabled={disabled}
        onChange={(e) => onValueChange(e.target.value)}
        className={cn(styles.input, hasValue && styles.inputWithClear, className)}
        {...props}
      />
      {hasValue && !disabled && (
        <button
          type="button"
          onClick={handleClear}
          aria-label={clearAriaLabel}
          className={cn(
            'absolute top-1/2 -translate-y-1/2 rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
            styles.clearButton
          )}
        >
          <X className={styles.clearIcon} />
        </button>
      )}
    </div>
  );
}
