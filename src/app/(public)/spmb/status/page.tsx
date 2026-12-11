import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/page-header";
import { StatusLookup } from "./_components/status-lookup";

export default function CekStatusPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div>
        <Button asChild variant="ghost" size="sm" className="text-xs -ml-2 text-muted-foreground hover:text-foreground">
          <Link href="/spmb" className="flex items-center gap-1.5">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Informasi SPMB</span>
          </Link>
        </Button>
      </div>

      <PageHeader
        title="Cek Status Pendaftaran Mandiri"
        badge="Pelacak SPMB"
        description="Masukkan Nomor WhatsApp/HP ayah atau ibu yang diisi saat mendaftar untuk melihat status semua pendaftaran dengan nomor tersebut."
      />

      <StatusLookup />
    </div>
  );
}
