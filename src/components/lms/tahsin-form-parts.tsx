'use client';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  PREDICATE_LABELS,
  SCORE_ASPECTS,
  TAHFIDZ_PREDICATES,
  type ScoreKey,
  type TahfidzPredicate,
} from '@/constants/quran';

export type ScoreForm = Record<ScoreKey, string>;

export const BLANK_SCORES: ScoreForm = {
  score_tajwid: '',
  score_makhraj: '',
  score_kelancaran: '',
};

export function scoresToForm(r: Record<ScoreKey, number | null>): ScoreForm {
  return {
    score_tajwid: r.score_tajwid?.toString() ?? '',
    score_makhraj: r.score_makhraj?.toString() ?? '',
    score_kelancaran: r.score_kelancaran?.toString() ?? '',
  };
}

export function scoresToPayload(f: ScoreForm): Record<ScoreKey, number | null> {
  const toNum = (v: string) => (v.trim() === '' ? null : Number(v));
  return {
    score_tajwid: toNum(f.score_tajwid),
    score_makhraj: toNum(f.score_makhraj),
    score_kelancaran: toNum(f.score_kelancaran),
  };
}

/** Tiga input nilai aspek tahsin (0–100, opsional). */
export function ScoreInputs({
  idPrefix,
  value,
  onChange,
}: {
  idPrefix: string;
  value: ScoreForm;
  onChange: (key: ScoreKey, v: string) => void;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-xs font-medium">Nilai (0–100, opsional)</legend>
      <div className="grid grid-cols-3 gap-3">
        {SCORE_ASPECTS.map((a) => (
          <div key={a.key} className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-${a.key}`} className="text-xs text-muted-foreground">
              {a.label}
            </Label>
            <Input
              id={`${idPrefix}-${a.key}`}
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={1}
              value={value[a.key]}
              onChange={(e) => onChange(a.key, e.target.value)}
            />
          </div>
        ))}
      </div>
    </fieldset>
  );
}

const PREDICATE_ACTIVE: Record<TahfidzPredicate, string> = {
  mumtaz: 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  jayyid_jiddan: 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300',
  jayyid: 'border-foreground/40 bg-muted text-foreground',
  maqbul: 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300',
};

/** Pilihan predikat sekali ketuk untuk form setoran tahsin. */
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
                'min-h-9 rounded-lg border px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                checked
                  ? PREDICATE_ACTIVE[p]
                  : 'border-border text-muted-foreground hover:bg-muted/60'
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
