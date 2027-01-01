import { getTahsinRecords } from '@/lib/data/tahfidz';
import { TahsinStudentView } from '@/components/lms/tahsin-student-view';
import { ChildPage } from '../_components/child-page';

export const instant = false;

export default async function WaliTahsinPage(props: {
  searchParams: Promise<{ anak?: string }>;
}) {
  const { anak } = await props.searchParams;
  return (
    <ChildPage
      anak={anak}
      title="Tahsin Anak"
      description="progres dan riwayat setoran tahsin."
    >
      {async (child) => {
        const tahsin = await getTahsinRecords([child.studentId]);
        return <TahsinStudentView records={tahsin} />;
      }}
    </ChildPage>
  );
}
