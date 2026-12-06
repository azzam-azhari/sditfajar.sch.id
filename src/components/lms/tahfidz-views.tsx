import type * as React from 'react';
import { StatusBadge } from '@/components/common/status-badge';
import { countAyatInRange, getSurah, nextReadingStart, PREDICATE_LABELS, SCORE_ASPECTS, TAHSIN_LEVEL_LABELS, type TahsinLevel } from '@/constants/quran';
import { formatDate } from '@/lib/date';
import { cn } from '@/lib/utils';
import type {
  TahfidzRecordView, TahfidzSummary, TahsinRecordView, TahsinSummary, TilawahRecordView, TilawahSummary,
} from '@/lib/data/tahfidz';

type Scored = Pick<TahfidzRecordView, 'score_tajwid' | 'score_makhraj' | 'score_kelancaran'>;

const PREDICATE_VARIANT = { mumtaz: 'success', jayyid_jiddan: 'info', jayyid: 'neutral', maqbul: 'warning' } as const;

export function surahLabel(number: number): string {
  const s = getSurah(number);
  return s ? `${s.number}. ${s.name}` : `Surah ${number}`;
}

export function tahsinLabel(level: TahsinLevel, pageStart: number, pageEnd?: number): string {
  const pages = pageEnd && pageEnd !== pageStart ? `${pageStart}–${pageEnd}` : `${pageStart}`;
  return `${TAHSIN_LEVEL_LABELS[level]} hal. ${pages}`;
}

/** Rentang bacaan: "78. An-Naba 1–12" atau lintas surah "An-Naba 30 – An-Nazi'at 15". */
export function tilawahLabel(r: { surah_start: number; ayat_start: number; surah_end: number; ayat_end: number }): string {
  if (r.surah_start === r.surah_end) return `${surahLabel(r.surah_start)} ${r.ayat_start}–${r.ayat_end}`;
  const name = (n: number) => getSurah(n)?.name ?? `Surah ${n}`;
  return `${name(r.surah_start)} ${r.ayat_start} – ${name(r.surah_end)} ${r.ayat_end}`;
}

/** Nilai aspek ringkas: "T 85 · M 80 · K 90" (hanya aspek yang terisi). */
export function ScoreCell({ record }: { record: Scored }) {
  const parts = SCORE_ASPECTS.filter((a) => record[a.key] !== null).map((a) => `${a.label[0]} ${record[a.key]}`);
  if (!parts.length) return <span className="text-xs text-muted-foreground">-</span>;
  return (
    <span className="font-mono text-xs" title={SCORE_ASPECTS.map((a) => `${a.label}: ${record[a.key] ?? '-'}`).join(', ')}>
      {parts.join(' · ')}
    </span>
  );
}

export function PredicateBadge({ value }: { value: TahfidzRecordView['predicate'] }) {
  return <StatusBadge status={PREDICATE_LABELS[value]} variant={PREDICATE_VARIANT[value]} size="sm" />;
}

type SummaryStat = { label: string; value: React.ReactNode };

/** Sorotan batas terakhir + tiga angka ringkas; tata letak sama untuk tahfidz & tahsin. */
function ProgressSummary({ label, headline, detail, stats }: { label: string; headline: string | null; detail?: string; stats: SummaryStat[] }) {
  return (
    <div className="space-y-3">
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
        <p className={cn('mt-0.5 break-words font-semibold', headline ? 'text-base text-foreground sm:text-lg' : 'text-sm text-muted-foreground')}>
          {headline ?? 'Belum ada setoran'}
        </p>
        {detail && <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>}
      </div>
      <div className="grid grid-cols-3 divide-x divide-border/70 rounded-lg bg-muted/40 py-2.5 text-center">
        {stats.map((s) => (
          <div key={s.label} className="min-w-0 px-2">
            <div className="truncate font-mono text-base font-semibold text-foreground">{s.value}</div>
            <div className="truncate text-[11px] text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Ringkasan progres hafalan (dipakai murid, wali, dan guru). */
export function TahfidzSummaryCards({ summary }: { summary: TahfidzSummary }) {
  const last = summary.last;
  const juz = last ? getSurah(last.surah_number)?.juz : undefined;
  return (
    <ProgressSummary
      label="Batas hafalan"
      headline={last ? `${surahLabel(last.surah_number)} ayat ${last.ayat_start}–${last.ayat_end}` : null}
      detail={last ? `Terakhir setor ${formatDate(last.record_date)}${juz ? ` · Juz ${juz}` : ''}` : undefined}
      stats={[
        { label: 'Setoran', value: summary.totalRecords },
        { label: 'Ayat', value: summary.totalAyat },
        { label: 'Juz tertinggi', value: summary.highestJuz ?? '-' },
      ]}
    />
  );
}


/** Ringkasan progres tahsin: batas terakhir (jilid + halaman) dan rata-rata nilai. */
export function TahsinSummaryCards({ summary }: { summary: TahsinSummary }) {
  const last = summary.last;
  return (
    <ProgressSummary
      label="Batas tahsin"
      headline={last ? tahsinLabel(last.level, last.page_start, last.page_end) : null}
      detail={last ? `Terakhir setor ${formatDate(last.record_date)}` : undefined}
      stats={[
        { label: 'Setoran', value: summary.totalRecords },
        { label: 'Jilid', value: last ? TAHSIN_LEVEL_LABELS[last.level].replace('Jilid ', '') : '-' },
        { label: 'Rata-rata nilai', value: summary.averageScore ?? '-' },
      ]}
    />
  );
}

/** Ringkasan bacaan Al-Qur'an: batas terakhir, jumlah ayat dibaca, dan rata-rata nilai. */
export function TilawahSummaryCards({ summary }: { summary: TilawahSummary }) {
  const last = summary.last;
  const next = last ? nextReadingStart(last.surah_end, last.ayat_end) : null;
  return (
    <ProgressSummary
      label="Batas bacaan"
      headline={last ? tilawahLabel(last) : null}
      detail={last && next ? `Terakhir baca ${formatDate(last.record_date)} · lanjut ${getSurah(next.surah)?.name ?? ''} ${next.ayat}` : undefined}
      stats={[
        { label: 'Setoran', value: summary.totalRecords },
        { label: 'Ayat dibaca', value: summary.totalAyat },
        { label: 'Rata-rata nilai', value: summary.averageScore ?? '-' },
      ]}
    />
  );
}

export type TimelineKind = 'bacaan' | 'tahsin' | 'hafalan';

/** Satu baris riwayat gabungan (serializable, dikirim ke komponen klien). */
export interface TimelineItem {
  id: string;
  kind: TimelineKind;
  date: string;
  title: string;
  amount: string | null;
  predicate: TahfidzRecordView['predicate'];
  score_tajwid: number | null;
  score_makhraj: number | null;
  score_kelancaran: number | null;
  teacher: string | null;
  notes: string | null;
}

/** Gabungkan semua catatan Al-Qur'an satu murid menjadi satu riwayat, terbaru dulu. */
export function buildQuranTimeline(
  tilawah: TilawahRecordView[],
  tahsin: TahsinRecordView[],
  tahfidz: TahfidzRecordView[]
): TimelineItem[] {
  const base = (r: TilawahRecordView | TahsinRecordView | TahfidzRecordView) => ({
    id: r.id,
    date: r.record_date,
    predicate: r.predicate,
    score_tajwid: r.score_tajwid,
    score_makhraj: r.score_makhraj,
    score_kelancaran: r.score_kelancaran,
    teacher: r.profiles?.name ?? null,
    notes: r.notes,
  });
  const items: TimelineItem[] = [
    ...tilawah.map((r) => ({
      ...base(r),
      kind: 'bacaan' as const,
      title: tilawahLabel(r),
      amount: `${countAyatInRange(r.surah_start, r.ayat_start, r.surah_end, r.ayat_end)} ayat`,
    })),
    ...tahsin.map((r) => ({
      ...base(r),
      kind: 'tahsin' as const,
      title: tahsinLabel(r.level, r.page_start, r.page_end),
      amount: `${r.page_end - r.page_start + 1} hal.`,
    })),
    ...tahfidz.map((r) => ({
      ...base(r),
      kind: 'hafalan' as const,
      title: `${surahLabel(r.surah_number)} ${r.ayat_start}–${r.ayat_end}`,
      amount: `${r.ayat_end - r.ayat_start + 1} ayat`,
    })),
  ];
  // Urutan stabil: tanggal terbaru dulu; dalam satu tanggal urutan sumber dipertahankan.
  return items.sort((a, b) => b.date.localeCompare(a.date));
}
