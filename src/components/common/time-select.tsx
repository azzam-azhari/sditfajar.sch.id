'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const pad = (n: number) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTES = Array.from({ length: 12 }, (_, i) => pad(i * 5));

/** Pemilih jam 24 jam (jam : menit). Nilai berformat `HH:MM`, sama dengan `<input type="time">`. */
export function TimeSelect({
  label,
  value,
  onChange,
}: {
  /** Nama kolom untuk pembaca layar, mis. "Mulai". */
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [hour = '00', minute = '00'] = value.split(':');
  // Jadwal lama bisa memakai menit di luar kelipatan 5; nilainya tetap harus bisa tampil.
  const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort();

  return (
    <div role="group" aria-label={label} className="flex items-center gap-1.5">
      <Select value={hour} onValueChange={(h) => onChange(`${h}:${minute}`)}>
        <SelectTrigger className="h-9 w-full min-w-0 text-xs tabular-nums" aria-label={`${label}: jam`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-60 min-w-0">
          {HOURS.map((h) => (
            <SelectItem key={h} value={h} className="text-xs tabular-nums">{h}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span aria-hidden="true" className="text-xs text-muted-foreground">:</span>
      <Select value={minute} onValueChange={(m) => onChange(`${hour}:${m}`)}>
        <SelectTrigger className="h-9 w-full min-w-0 text-xs tabular-nums" aria-label={`${label}: menit`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-60 min-w-0">
          {minutes.map((m) => (
            <SelectItem key={m} value={m} className="text-xs tabular-nums">{m}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
