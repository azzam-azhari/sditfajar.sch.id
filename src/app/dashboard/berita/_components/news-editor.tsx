'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { createNewsAction, updateNewsAction } from '@/actions/news.actions';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import { compressNewsCoverClient } from '@/lib/images/compress-image-client';
import { applyMarkdown, type MarkdownAction } from '@/lib/markdown';
import { CoverUploadField } from './cover-upload-field';
import { MarkdownToolbar } from './markdown-toolbar';
import { NewsPreview } from './news-preview';
import type { NewsItem } from './berita-client';

// Server action menerima body via proxy (batas ~10MB); cover dibatasi 5 MB di client
// agar request tidak terpotong ("Unexpected end of form").
const MAX_COVER_BYTES = 5 * 1024 * 1024;
const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function coverError(file: File | null): string | null {
  if (!file) return null;
  if (!COVER_TYPES.includes(file.type)) return 'Format cover harus JPG, PNG, atau WebP.';
  if (file.size > MAX_COVER_BYTES) return `Ukuran cover ${(file.size / 1024 / 1024).toFixed(1)} MB melebihi batas 5 MB.`;
  return null;
}

const LIST_PATH = '/dashboard/berita';

export function NewsEditor({
  post,
  authorName,
  previewDate,
}: {
  post?: NewsItem;
  authorName: string;
  /** Tanggal yang ditampilkan di pratinjau (tanggal terbit, atau hari ini untuk draf). */
  previewDate: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const {
    progress: coverProgress,
    isUploading: isCoverUploading,
    upload: uploadNews,
    cancel: cancelCoverUpload,
    reset: resetCoverUpload,
  } = useUploadProgress();
  const formRef = React.useRef<HTMLFormElement>(null);
  const contentRef = React.useRef<HTMLTextAreaElement>(null);

  const [title, setTitle] = React.useState(post?.title ?? '');
  const [slug, setSlug] = React.useState(post?.slug ?? '');
  const [excerpt, setExcerpt] = React.useState(post?.excerpt ?? '');
  const [content, setContent] = React.useState(post?.content ?? '');
  const [coverFile, setCoverFile] = React.useState<File | null>(null);
  const [coverOriginalSize, setCoverOriginalSize] = React.useState<number | null>(null);
  const [isCompressingCover, setIsCompressingCover] = React.useState(false);
  const [removeCover, setRemoveCover] = React.useState(false);
  const [status, setStatus] = React.useState<'draft' | 'published'>(post?.status === 'published' ? 'published' : 'draft');

  // URL sementara untuk pratinjau file cover yang baru dipilih; dilepas saat diganti atau keluar halaman.
  const [coverObjectUrl, setCoverObjectUrl] = React.useState<string | null>(null);
  const coverUrlRef = React.useRef<string | null>(null);
  const coverPickSeqRef = React.useRef(0);
  const selectCover = (file: File | null, originalSize: number | null = null) => {
    if (coverUrlRef.current) URL.revokeObjectURL(coverUrlRef.current);
    coverUrlRef.current = file ? URL.createObjectURL(file) : null;
    setCoverObjectUrl(coverUrlRef.current);
    setCoverFile(file);
    setCoverOriginalSize(originalSize);
  };
  const clearCover = () => {
    coverPickSeqRef.current += 1;
    setIsCompressingCover(false);
    resetCoverUpload();
    selectCover(null, null);
  };
  React.useEffect(
    () => () => {
      coverPickSeqRef.current += 1;
      if (coverUrlRef.current) URL.revokeObjectURL(coverUrlRef.current);
    },
    []
  );
  const coverSrc = coverObjectUrl ?? (removeCover ? null : post?.cover_url ?? null);

  const handleCoverSelect = async (file: File) => {
    const invalid = coverError(file);
    if (invalid) {
      toast.error(invalid);
      return;
    }
    const seq = ++coverPickSeqRef.current;
    selectCover(file, null);
    setRemoveCover(false);
    setIsCompressingCover(true);

    const result = await compressNewsCoverClient(file);
    if (coverPickSeqRef.current !== seq) return;

    setIsCompressingCover(false);
    if (result.file !== file) {
      selectCover(result.file, result.wasCompressed ? result.originalSize : null);
    }
  };

  // Slug otomatis dari judul hanya saat menulis berita baru.
  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!post) {
      setSlug(
        val
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, '')
          .replace(/\s+/g, '-')
          .slice(0, 60)
      );
    }
  };

  const format = (action: MarkdownAction) => {
    const el = contentRef.current;
    if (!el) return;
    const edit = applyMarkdown(content, el.selectionStart, el.selectionEnd, action);
    setContent(edit.value);
    // Seleksi baru dipasang setelah React menulis nilai baru ke textarea.
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(edit.start, edit.end);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCompressingCover || isCoverUploading) return;
    const invalidCover = coverError(coverFile);
    if (invalidCover) {
      toast.error(invalidCover);
      return;
    }
    const values = { title, slug, excerpt, content, status };

    const handleSuccess = (message?: string) => {
      toast.success(message);
      // Halaman /baru tetap tersimpan beserta state-nya (cacheComponents); kosongkan agar siap untuk artikel berikutnya.
      if (!post) {
        setTitle('');
        setSlug('');
        setExcerpt('');
        setContent('');
        setStatus('draft');
        setRemoveCover(false);
        clearCover();
        formRef.current?.reset();
      }
      router.push(LIST_PATH);
      router.refresh();
    };

    if (coverFile) {
      const formData = new FormData();
      formData.append('payload', JSON.stringify({ id: post?.id, values, removeCover }));
      formData.append('file', coverFile);
      const res = await uploadNews<{ id: string } | void>('/api/uploads/news', formData, {
        fileName: coverFile.name,
        uploadingLabel: 'Mengunggah foto cover…',
        processingLabel: 'Memproses & menyimpan artikel…',
      });
      if (res.cancelled) {
        toast.info('Unggahan artikel dibatalkan.');
        return;
      }
      if (res.success) handleSuccess(res.message);
      else toast.error(res.error);
      return;
    }

    startTransition(async () => {
      const res = post
        ? await updateNewsAction(post.id, values, { file: null, remove: removeCover })
        : await createNewsAction(values, null);

      if (res.success) handleSuccess(res.message);
      else toast.error(res.error);
    });
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-border/80 bg-card p-5 shadow-xs">
        <div className="space-y-1.5">
          <Label htmlFor="news-title" className="text-xs font-medium">Judul Artikel Berita</Label>
          <Input
            id="news-title"
            required
            placeholder="Contoh: Murid SDIT Fajar Raih Juara 1 MHQ Tingkat Kota Depok"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            className="h-9 w-full text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="news-slug" className="text-xs font-medium">Slug URL</Label>
            <Input
              id="news-slug"
              required
              placeholder="murid-raih-juara-1-mhq"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="h-9 w-full font-mono text-sm"
            />
            <p className="truncate text-[11px] text-muted-foreground">Alamat: /berita/{slug || 'slug-artikel'}</p>
          </div>

          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="news-status" className="text-xs font-medium">Status Publikasi</Label>
            <Select value={status} onValueChange={(v: 'draft' | 'published') => setStatus(v)}>
              <SelectTrigger id="news-status" className="h-9 w-full text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Konsep (Draft - Belum Tayang)</SelectItem>
                <SelectItem value="published">Terbit (Published - Tayang di Web)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground">Hanya artikel berstatus Terbit yang tampil di website.</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="news-excerpt" className="text-xs font-medium">Cuplikan Ringkas (Excerpt)</Label>
          <Input
            id="news-excerpt"
            placeholder="Ringkasan 1–2 kalimat untuk kartu cuplikan..."
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            className="h-9 w-full text-sm"
          />
          <p className="text-[11px] text-muted-foreground">Tampil di kartu berita & hasil pencarian Google.</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="news-cover" className="text-xs font-medium">
            Foto Cover <span className="font-normal text-muted-foreground">(Opsional)</span>
          </Label>
          <CoverUploadField
            id="news-cover"
            file={coverFile}
            previewSrc={coverSrc}
            hasExistingCover={Boolean(post?.cover_url)}
            markedForRemoval={removeCover}
            compressing={isCompressingCover}
            originalFileSize={coverOriginalSize}
            disabled={isPending || isCoverUploading}
            uploadProgress={coverProgress}
            onCancelUpload={cancelCoverUpload}
            onSelectFile={handleCoverSelect}
            onClearFile={clearCover}
            onRemoveExisting={() => setRemoveCover(true)}
            onUndoRemoveExisting={() => setRemoveCover(false)}
            onReject={(msg) => toast.error(msg)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="news-content" className="text-xs font-medium">Isi Lengkap Berita</Label>
          <div>
            <Textarea
              ref={contentRef}
              id="news-content"
              required
              rows={16}
              placeholder="Tuliskan isi berita selengkapnya di sini... (pisahkan paragraf dengan baris kosong)"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={(e) => {
                if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
                const action = ({ b: 'bold', i: 'italic' } as const)[e.key.toLowerCase() as 'b' | 'i'];
                if (!action) return;
                e.preventDefault();
                format(action);
              }}
              className="block min-h-80 w-full resize-y rounded-b-none text-sm"
            />
            <MarkdownToolbar onAction={format} />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t pt-4">
          <Button asChild type="button" variant="outline" className="h-9">
            <Link href={LIST_PATH}>Batal</Link>
          </Button>
          <Button type="submit" className="h-9" disabled={isPending || isCompressingCover || isCoverUploading}>
            {isCoverUploading ? 'Mengunggah…' : isPending ? 'Menyimpan...' : 'Simpan Artikel'}
          </Button>
        </div>
      </form>

      <div className="lg:sticky lg:top-20">
        <NewsPreview
          title={title}
          excerpt={excerpt}
          content={content}
          coverSrc={coverSrc}
          authorName={authorName}
          publishedAt={previewDate}
        />
      </div>
    </div>
  );
}
