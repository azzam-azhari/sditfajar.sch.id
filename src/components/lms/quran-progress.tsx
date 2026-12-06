import { SectionCard } from '@/components/lms/section-card';
import { QuranTimeline } from '@/components/lms/quran-timeline';
import { TahfidzSummaryCards, TahsinSummaryCards, TilawahSummaryCards, buildQuranTimeline } from '@/components/lms/tahfidz-views';
import {
  summarizeTahfidz, summarizeTahsin, summarizeTilawah,
  type TahfidzRecordView, type TahsinRecordView, type TilawahRecordView,
} from '@/lib/data/tahfidz';

interface QuranRecords {
  tilawah: TilawahRecordView[];
  tahsin: TahsinRecordView[];
  tahfidz: TahfidzRecordView[];
}

/** Tiga panel batas terakhir: bacaan, tahsin, hafalan (guru, murid, wali). */
export function QuranProgressPanels({ tilawah, tahsin, tahfidz }: QuranRecords) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      <section aria-label="Progres bacaan" className="rounded-lg border border-border/80 p-4">
        <TilawahSummaryCards summary={summarizeTilawah(tilawah)} />
      </section>
      <section aria-label="Progres tahsin" className="rounded-lg border border-border/80 p-4">
        <TahsinSummaryCards summary={summarizeTahsin(tahsin)} />
      </section>
      <section aria-label="Progres hafalan" className="rounded-lg border border-border/80 p-4 md:col-span-2 xl:col-span-1">
        <TahfidzSummaryCards summary={summarizeTahfidz(tahfidz)} />
      </section>
    </div>
  );
}

/** Progres + riwayat gabungan untuk halaman murid & wali murid (hanya baca). */
export function QuranProgressView(records: QuranRecords) {
  return (
    <div className="space-y-6">
      <SectionCard title="Progres">
        <QuranProgressPanels {...records} />
      </SectionCard>
      <SectionCard title="Riwayat" description="Semua catatan bacaan, tahsin, dan hafalan dari ustadz/ustadzah.">
        <QuranTimeline items={buildQuranTimeline(records.tilawah, records.tahsin, records.tahfidz)} emptyText="Belum ada catatan." />
      </SectionCard>
    </div>
  );
}
