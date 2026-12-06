'use client';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SCORE_ASPECTS, type ScoreKey } from '@/constants/quran';

export type ScoreForm = Record<ScoreKey, string>;

export const BLANK_SCORES: ScoreForm = { score_tajwid: '', score_makhraj: '', score_kelancaran: '' };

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

/** Tiga input nilai aspek (0–100, opsional) untuk form setoran tahsin & tahfidz. */
export function ScoreInputs({ idPrefix, value, onChange }: { idPrefix: string; value: ScoreForm; onChange: (key: ScoreKey, v: string) => void }) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-xs font-medium">Nilai (0–100, opsional)</legend>
      <div className="grid grid-cols-3 gap-3">
        {SCORE_ASPECTS.map((a) => (
          <div key={a.key} className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-${a.key}`} className="text-xs text-muted-foreground">{a.label}</Label>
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
