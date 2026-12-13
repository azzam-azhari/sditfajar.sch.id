import { Suspense } from "react";
import { getPublicSpmbInfo } from "@/lib/data/spmb";
import { getSchoolNpsn } from "@/lib/data/reference";
import { SuccessReceipt } from "./_components/success-receipt";

async function Receipt({ params }: { params: Promise<{ registrationNumber: string }> }) {
  const [{ registrationNumber }, info, npsn] = await Promise.all([params, getPublicSpmbInfo(), getSchoolNpsn()]);
  return (
    <SuccessReceipt
      regNumber={decodeURIComponent(registrationNumber)}
      academicYearName={info.academicYearName}
      npsn={npsn}
    />
  );
}

export default function PendaftaranSuksesPage({
  params,
}: {
  params: Promise<{ registrationNumber: string }>;
}) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-8 h-96 animate-pulse rounded-xl bg-muted/40" />}>
      <Receipt params={params} />
    </Suspense>
  );
}
