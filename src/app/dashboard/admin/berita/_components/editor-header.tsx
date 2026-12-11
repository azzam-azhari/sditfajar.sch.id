import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export function EditorHeader({ title }: { title: string }) {
  return (
    <div className="space-y-2">
      <Link
        href="/dashboard/admin/berita"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        Kembali ke daftar berita
      </Link>
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">{title}</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Publikasikan kegiatan murid, artikel keagamaan, dan kabar prestasi sekolah. Pratinjau di samping mengikuti isian Anda.
        </p>
      </div>
    </div>
  );
}
