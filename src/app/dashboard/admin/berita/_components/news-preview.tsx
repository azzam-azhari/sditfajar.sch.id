import { Calendar, Clock, Eye, Newspaper } from 'lucide-react';
import { StatusBadge } from '@/components/common/status-badge';

interface NewsPreviewProps {
  title: string;
  excerpt: string;
  content: string;
  coverSrc: string | null;
  authorName: string;
  publishedAt: string;
}

/** Pratinjau langsung artikel, mengikuti tampilan halaman publik /berita/[slug] dan kartu daftar berita. */
export function NewsPreview({ title, excerpt, content, coverSrc, authorName, publishedAt }: NewsPreviewProps) {
  const paragraphs = content.trim() ? content.trim().split(/\n\n+/) : [];
  const [lead, ...body] = paragraphs;
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const readMinutes = Math.max(1, Math.round(wordCount / 200));
  const date = new Date(publishedAt).toLocaleDateString('id-ID', { dateStyle: 'full' });
  const shownTitle = title.trim() || 'Judul artikel berita';

  const cover = (aspect: string, iconSize: string) =>
    coverSrc ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={coverSrc} alt="Pratinjau cover" className={`${aspect} w-full object-cover`} />
    ) : (
      <div className={`flex ${aspect} items-center justify-center bg-muted/30 text-muted-foreground`}>
        <Newspaper className={iconSize} />
      </div>
    );

  return (
    <div className="rounded-xl border border-border/80 bg-card shadow-xs">
      <div className="flex items-center gap-2 border-b border-border/80 px-4 py-3">
        <Eye className="size-4 text-primary" />
        <h2 className="text-sm font-semibold text-foreground">Pratinjau</h2>
        <span className="ml-auto text-[11px] text-muted-foreground">Mengikuti isian form</span>
      </div>

      <div className="space-y-8 p-5 lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto">
        {/* Halaman detail */}
        <article className="space-y-5">
          <div className="overflow-hidden rounded-lg border border-border/60">{cover('aspect-video', 'size-10')}</div>
          <header className="space-y-4 border-b border-border/80 pb-5">
            <StatusBadge status="Kegiatan" variant="info" />
            <h1 className={`text-2xl font-bold leading-tight tracking-tight ${title.trim() ? 'text-foreground' : 'text-muted-foreground/60'}`}>
              {shownTitle}
            </h1>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span>
                Penulis: <span className="font-medium text-foreground">{authorName}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="size-4" />
                {date}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="size-4" />
                {readMinutes} menit baca
              </span>
            </div>
          </header>
          {paragraphs.length > 0 ? (
            <div className="space-y-4 text-sm leading-7 text-foreground/90">
              {lead && <p className="text-base leading-7 text-foreground">{lead}</p>}
              {body.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground/60">Isi berita akan tampil di sini…</p>
          )}
        </article>

        {/* Kartu daftar berita */}
        <div className="space-y-2 border-t border-dashed border-border/80 pt-5">
          <p className="text-xs font-medium text-muted-foreground">Tampilan di kartu daftar berita</p>
          <div className="max-w-sm overflow-hidden rounded-xl border border-border/80 bg-card shadow-xs">
            {cover('aspect-video', 'size-8')}
            <div className="space-y-3 p-5">
              <div className="flex items-center justify-between font-mono text-xs text-muted-foreground">
                <span>Kegiatan</span>
                <span>{new Date(publishedAt).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</span>
              </div>
              <h4 className="text-base font-semibold tracking-tight text-foreground">{shownTitle}</h4>
              <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                {excerpt.trim() || 'Warta terbaru dari publikasi resmi SDIT Fajar.'}
              </p>
              <p className="border-t border-border/60 pt-3 text-[11px] text-muted-foreground">Penulis: {authorName}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
