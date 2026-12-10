import { requireRole, requirePermission } from '@/lib/supabase/auth-helpers';
import { PageHeader } from '@/components/common/page-header';
import { FinanceConsoleSection } from '@/components/finance/finance-page';

export const instant = false;

export default async function GuruKeuanganPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole(['guru']);
  // Fitur berbasis jabatan: hanya guru yang jabatannya punya permission keuangan.verifikasi (mis. Bendahara).
  await requirePermission('keuangan.verifikasi');
  return (
    <div className="space-y-6">
      <PageHeader
        title="Keuangan Sekolah"
        description="Khusus jabatan dengan hak akses Verifikasi Keuangan (mis. Bendahara): verifikasi bukti transfer wali murid dan catat pembayaran tunai. Pembuatan tagihan dilakukan admin."
      />
      <FinanceConsoleSection canManageInvoices={false} searchParams={props.searchParams} />
    </div>
  );
}
