import { SectionCard } from '@/components/lms/section-card';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { PredicateBadge, ScoreCell, TahsinSummaryCards } from '@/components/lms/tahfidz-views';
import { TAHSIN_LEVEL_LABELS } from '@/constants/quran';
import { formatDate } from '@/lib/date';
import { summarizeTahsin, type TahsinRecordView } from '@/lib/data/tahfidz';

/** Tampilan ringkas Tahsin khusus murid & wali murid (hanya baca). */
export function TahsinStudentView({ records }: { records: TahsinRecordView[] }) {
  return (
    <div className="space-y-5">
      <SectionCard title="Ringkasan Tahsin">
        <TahsinSummaryCards summary={summarizeTahsin(records)} />
      </SectionCard>

      <SectionCard
        title="Riwayat Setoran Tahsin"
        description="Daftar setoran tahsin yang dicatat oleh pengampu."
      >
        <ZebraDataTable<TahsinRecordView>
          data={records}
          keyExtractor={(r) => r.id}
          emptyText="Belum ada catatan setoran tahsin."
          mobileLayout="stacked"
          columns={[
            {
              header: 'Tanggal',
              isMono: true,
              cell: (r) => formatDate(r.record_date),
            },
            {
              header: 'Jilid',
              cardSlot: 'title',
              cell: (r) => (
                <span className="font-semibold">{TAHSIN_LEVEL_LABELS[r.level]}</span>
              ),
            },
            {
              header: 'Halaman',
              isMono: true,
              cell: (r) =>
                r.page_end !== r.page_start ? `${r.page_start}–${r.page_end}` : r.page_start,
            },
            {
              header: 'Nilai',
              cell: (r) => <ScoreCell record={r} />,
            },
            {
              header: 'Predikat',
              cardSlot: 'action',
              cell: (r) => <PredicateBadge value={r.predicate} />,
            },
            {
              header: 'Pengampu',
              cell: (r) => <span className="text-xs">{r.profiles?.name ?? '-'}</span>,
            },
            {
              header: 'Catatan',
              cell: (r) => (
                <span className="text-xs text-muted-foreground">{r.notes || '-'}</span>
              ),
            },
          ]}
        />
      </SectionCard>
    </div>
  );
}
