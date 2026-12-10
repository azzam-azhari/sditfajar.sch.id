import { Skeleton } from '@/components/ui/skeleton';

/** Placeholder satu kartu/seksi saat datanya masih dimuat (fallback <Suspense>). */
export function SectionSkeleton({ label = 'Memuat data' }: { label?: string }) {
  return (
    <div className="space-y-4 rounded-xl border border-border/80 bg-card p-5" aria-busy="true" aria-label={label}>
      <Skeleton className="h-6 w-48 rounded-md" />
      <Skeleton className="h-40 w-full rounded-lg" />
    </div>
  );
}
