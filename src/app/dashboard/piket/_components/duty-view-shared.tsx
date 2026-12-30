'use client';

import { LayoutGrid, Table2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type DutyViewMode = 'card' | 'table';

export function DutyViewSwitcher({
  value,
  onChange,
}: {
  value: DutyViewMode;
  onChange: (mode: DutyViewMode) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Mode tampilan jadwal piket"
      className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-muted/60 p-1"
    >
      <button
        type="button"
        role="tab"
        aria-selected={value === 'card'}
        onClick={() => onChange('card')}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
          value === 'card'
            ? 'bg-background font-medium text-foreground shadow-xs'
            : 'text-muted-foreground hover:text-foreground'
        )}
      >
        <LayoutGrid className="size-3.5" aria-hidden />
        Kartu
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={value === 'table'}
        onClick={() => onChange('table')}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
          value === 'table'
            ? 'bg-background font-medium text-foreground shadow-xs'
            : 'text-muted-foreground hover:text-foreground'
        )}
      >
        <Table2 className="size-3.5" aria-hidden />
        Tabel
      </button>
    </div>
  );
}

export interface DayThemeTokens {
  header: string;
  badge: string;
  avatar: string;
  ring: string;
  dot: string;
}

export const DAY_THEME: Record<number, DayThemeTokens> = {
  1: {
    header: 'bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-700 dark:to-indigo-700',
    badge:
      'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300',
    avatar: 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300',
    ring: 'ring-blue-500/35',
    dot: 'bg-blue-500',
  },
  2: {
    header:
      'bg-gradient-to-r from-emerald-600 to-teal-600 dark:from-emerald-700 dark:to-teal-700',
    badge:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300',
    avatar: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
    ring: 'ring-emerald-500/35',
    dot: 'bg-emerald-500',
  },
  3: {
    header:
      'bg-gradient-to-r from-violet-600 to-purple-600 dark:from-violet-700 dark:to-purple-700',
    badge:
      'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/60 dark:bg-violet-950/50 dark:text-violet-300',
    avatar: 'bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300',
    ring: 'ring-violet-500/35',
    dot: 'bg-violet-500',
  },
  4: {
    header:
      'bg-gradient-to-r from-amber-500 to-orange-500 dark:from-amber-600 dark:to-orange-600',
    badge:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300',
    avatar: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
    ring: 'ring-amber-500/35',
    dot: 'bg-amber-500',
  },
  5: {
    header: 'bg-gradient-to-r from-sky-600 to-cyan-600 dark:from-sky-700 dark:to-cyan-700',
    badge:
      'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-300',
    avatar: 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
    ring: 'ring-sky-500/35',
    dot: 'bg-sky-500',
  },
  6: {
    header: 'bg-gradient-to-r from-rose-600 to-pink-600 dark:from-rose-700 dark:to-pink-700',
    badge:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300',
    avatar: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
    ring: 'ring-rose-500/35',
    dot: 'bg-rose-500',
  },
  7: {
    header:
      'bg-gradient-to-r from-slate-600 to-slate-700 dark:from-slate-700 dark:to-slate-800',
    badge:
      'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300',
    avatar: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
    ring: 'ring-slate-500/35',
    dot: 'bg-slate-500',
  },
};

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
