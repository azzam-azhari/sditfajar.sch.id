'use client';

import * as React from 'react';
import { Clock, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const QUICK_PRESETS = ['07:00', '08:00', '10:00', '13:00'] as const;

function currentJakartaTime(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
}

export interface TimePickerProps {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  className?: string;
}

export function TimePicker({
  id,
  value,
  onChange,
  placeholder = '--:--',
  clearable = false,
  disabled = false,
  className,
}: TimePickerProps) {
  const [open, setOpen] = React.useState(false);
  const hourListRef = React.useRef<HTMLDivElement | null>(null);
  const minuteListRef = React.useRef<HTMLDivElement | null>(null);

  const [selectedHour, selectedMinute] = React.useMemo(() => {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
    return match ? [match[1], match[2]] : ['', ''];
  }, [value]);

  React.useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => {
      const activeHour = hourListRef.current?.querySelector('[data-active="true"]');
      const activeMinute = minuteListRef.current?.querySelector('[data-active="true"]');
      activeHour?.scrollIntoView({ block: 'center' });
      activeMinute?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(raf);
  }, [open]);

  const handleHourClick = (hour: string) => {
    onChange(`${hour}:${selectedMinute || '00'}`);
  };

  const handleMinuteClick = (minute: string) => {
    onChange(`${selectedHour || '08'}:${minute}`);
  };

  const handleClear = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onChange('');
  };

  return (
    <Popover open={open} onOpenChange={(next) => !disabled && setOpen(next)}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          className={cn(
            'flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 py-1 text-sm font-normal shadow-xs transition-colors outline-none',
            'hover:bg-accent/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
            'disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30 dark:hover:bg-input/50',
            className
          )}
        >
          <span
            className={cn(
              'font-mono text-sm tabular-nums',
              value ? 'text-foreground' : 'text-muted-foreground'
            )}
          >
            {value || placeholder}
          </span>
          <span className="flex items-center gap-1.5 shrink-0">
            {clearable && value && !disabled && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Kosongkan jam"
                onClick={handleClear}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleClear(e);
                }}
                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              >
                <X className="size-3.5" />
              </span>
            )}
            <Clock className="size-4 text-muted-foreground" aria-hidden />
          </span>
        </button>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-64 p-0 overflow-hidden">
        {/* Header readout & quick actions */}
        <div className="flex items-center justify-between gap-2 border-b border-border/80 bg-muted/30 px-3 py-2">
          <span className="font-mono text-base font-semibold tracking-tight tabular-nums">
            {value || '--:--'}
          </span>
          <ButtonGroup aria-label="Aksi cepat waktu">
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="text-[11px]"
              onClick={() => onChange(currentJakartaTime())}
            >
              Sekarang
            </Button>
            {clearable && value && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                className="text-[11px] text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                onClick={() => onChange('')}
              >
                Hapus
              </Button>
            )}
          </ButtonGroup>
        </div>

        {/* Preset jam cepat */}
        <div className="grid grid-cols-4 gap-1 border-b border-border/60 px-2.5 py-2">
          {QUICK_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onChange(preset)}
              className={cn(
                'rounded-md border px-1.5 py-1 font-mono text-[11px] tabular-nums transition-colors',
                value === preset
                  ? 'border-primary bg-primary text-primary-foreground font-medium'
                  : 'border-border/70 bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              {preset}
            </button>
          ))}
        </div>

        {/* Kolom Jam & Menit */}
        <div className="grid grid-cols-2 divide-x divide-border/60">
          <div>
            <div className="border-b border-border/50 bg-muted/20 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Jam
            </div>
            <div
              ref={hourListRef}
              onWheel={(e) => e.stopPropagation()}
              className="h-48 overflow-y-auto p-1.5 space-y-0.5"
            >
              {HOURS.map((hour) => {
                const active = hour === selectedHour;
                return (
                  <button
                    key={hour}
                    type="button"
                    data-active={active}
                    onClick={() => handleHourClick(hour)}
                    className={cn(
                      'flex w-full items-center justify-center rounded-md py-1.5 font-mono text-xs tabular-nums transition-colors',
                      active
                        ? 'bg-primary font-semibold text-primary-foreground'
                        : 'text-foreground hover:bg-accent'
                    )}
                  >
                    {hour}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="border-b border-border/50 bg-muted/20 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Menit
            </div>
            <div
              ref={minuteListRef}
              onWheel={(e) => e.stopPropagation()}
              className="h-48 overflow-y-auto p-1.5 space-y-0.5"
            >
              {MINUTES.map((minute) => {
                const active = minute === selectedMinute;
                return (
                  <button
                    key={minute}
                    type="button"
                    data-active={active}
                    onClick={() => handleMinuteClick(minute)}
                    className={cn(
                      'flex w-full items-center justify-center rounded-md py-1.5 font-mono text-xs tabular-nums transition-colors',
                      active
                        ? 'bg-primary font-semibold text-primary-foreground'
                        : 'text-foreground hover:bg-accent'
                    )}
                  >
                    {minute}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-border/80 bg-muted/20 px-2.5 py-2">
          <Button
            type="button"
            size="sm"
            className="h-7 px-3 text-xs"
            onClick={() => setOpen(false)}
          >
            Selesai
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
