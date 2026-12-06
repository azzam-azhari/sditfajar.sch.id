import { getTahfidzRecords, getTahsinRecords, getTilawahRecords } from '@/lib/data/tahfidz';
import { QuranProgressView } from '@/components/lms/quran-progress';
import { ChildPage } from '../_components/child-page';

export const instant = false;

export default async function WaliTahfidzPage(props: { searchParams: Promise<{ anak?: string }> }) {
  const { anak } = await props.searchParams;
  return (
    <ChildPage anak={anak} title="Hafalan Qur'an Anak" description="progres dan riwayat bacaan, tahsin, dan hafalan.">
      {async (child) => {
        const ids = [child.studentId];
        const [tahfidz, tahsin, tilawah] = await Promise.all([getTahfidzRecords(ids), getTahsinRecords(ids), getTilawahRecords(ids)]);
        return <QuranProgressView tilawah={tilawah} tahsin={tahsin} tahfidz={tahfidz} />;
      }}
    </ChildPage>
  );
}
