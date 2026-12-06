'use client';

import { cn } from '@/lib/utils';
import { PREDICATE_LABELS, TAHFIDZ_PREDICATES, type TahfidzPredicate } from '@/constants/quran';

const ACTIVE: Record<TahfidzPredicate, string> = {
  mumtaz: 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  jayyid_jiddan: 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300',
  jayyid: 'border-foreground/40 bg-muted text-foreground',
  maqbul: 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300',
};

/** Pilihan predikat sekali ketuk (pengganti dropdown) untuk form setoran Al-Qur'an. */
export function PredicateSegment({
  value,
  onChange,
  label = 'Predikat',
}: {
  value: TahfidzPredicate;
  onChange: (value: TahfidzPredicate) => void;
  label?: string;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-xs font-medium">{label}</legend>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TAHFIDZ_PREDICATES.map((p) => {
          const checked = p === value;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => onChange(p)}
              className={cn(
                'min-h-10 rounded-lg border px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                checked ? ACTIVE[p] : 'border-border text-muted-foreground hover:bg-muted/60'
              )}
            >
              {PREDICATE_LABELS[p]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
