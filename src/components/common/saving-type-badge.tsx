import { cn } from '@/lib/utils';

export type SavingType = 'deposit' | 'withdrawal';

export const SAVING_TYPE_LABEL: Record<SavingType, string> = { deposit: 'Setoran', withdrawal: 'Penarikan' };

export function SavingTypeBadge({ type }: { type: SavingType }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium',
        type === 'deposit'
          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
          : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400'
      )}
    >
      {SAVING_TYPE_LABEL[type]}
    </span>
  );
}
