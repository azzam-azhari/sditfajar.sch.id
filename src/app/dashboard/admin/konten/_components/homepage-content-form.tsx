'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Link2,
  PlayCircle,
  RotateCcw,
  Save,
  Video,
} from 'lucide-react';
import { toast } from 'sonner';
import { updateHomepageVideoAction } from '@/actions/content.actions';
import { YoutubeFacade } from '@/components/common/youtube-facade';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { HomepageVideoContent } from '@/lib/data/homepage-content';
import { YOUTUBE_CHANNEL_URL } from '@/lib/seo/site';
import { normalizeYouTubeUrl, parseYouTubeInput } from '@/lib/youtube';

interface HomepageContentFormProps {
  initialContent: HomepageVideoContent;
}

function formatUpdatedAt(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function HomepageContentForm({ initialContent }: HomepageContentFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const [savedContent, setSavedContent] = React.useState<HomepageVideoContent>(initialContent);
  const [youtubeInput, setYoutubeInput] = React.useState(initialContent.embedUrl);
  const [watchUrlInput, setWatchUrlInput] = React.useState(initialContent.customWatchUrl ?? '');
  const [title, setTitle] = React.useState(initialContent.title);
  const [description, setDescription] = React.useState(initialContent.description);

  const parsedYouTube = React.useMemo(() => parseYouTubeInput(youtubeInput), [youtubeInput]);

  const trimmedWatchUrl = watchUrlInput.trim();
  const normalizedCustomWatchUrl = React.useMemo(
    () => (trimmedWatchUrl ? normalizeYouTubeUrl(trimmedWatchUrl) : null),
    [trimmedWatchUrl]
  );
  const isWatchUrlValid = trimmedWatchUrl === '' || normalizedCustomWatchUrl !== null;

  const previewVideoId = parsedYouTube?.videoId ?? savedContent.videoId;
  const previewWatchUrl =
    normalizedCustomWatchUrl ?? parsedYouTube?.watchUrl ?? savedContent.watchUrl;
  const previewTitle = title.trim() || savedContent.title;
  const previewDescription = description.trim() || savedContent.description;
  const formattedUpdated = formatUpdatedAt(savedContent.updatedAt);

  const handleReset = () => {
    setYoutubeInput(savedContent.embedUrl);
    setWatchUrlInput(savedContent.customWatchUrl ?? '');
    setTitle(savedContent.title);
    setDescription(savedContent.description);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const res = await updateHomepageVideoAction({
        youtube_input: youtubeInput,
        youtube_watch_url: watchUrlInput,
        video_title: title,
        video_description: description,
      });

      if (res.success) {
        setSavedContent(res.data);
        setYoutubeInput(res.data.embedUrl);
        setWatchUrlInput(res.data.customWatchUrl ?? '');
        setTitle(res.data.title);
        setDescription(res.data.description);
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Kolom Form */}
      <Card className="border-border/80 xl:col-span-7">
        <form onSubmit={handleSubmit} className="flex h-full flex-col">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Video className="size-4 text-primary" />
                Video YouTube Informasi Terkini
              </CardTitle>
              {formattedUpdated && (
                <span className="text-[11px] text-muted-foreground">
                  Terakhir diubah: {formattedUpdated}
                </span>
              )}
            </div>
            <CardDescription className="text-xs">
              Tempel link embed YouTube, kode{' '}
              <code className="rounded bg-muted px-1 py-0.5">&lt;iframe&gt;</code> utuh dari tombol
              Bagikan → Sematkan, tautan <code className="rounded bg-muted px-1 py-0.5">watch?v=</code>,{' '}
              <code className="rounded bg-muted px-1 py-0.5">youtu.be</code>, atau ID video 11 karakter.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="youtube_input">Link Embed / Kode Iframe YouTube</Label>
              <Textarea
                id="youtube_input"
                name="youtube_input"
                rows={3}
                value={youtubeInput}
                onChange={(e) => setYoutubeInput(e.target.value)}
                placeholder={'https://www.youtube-nocookie.com/embed/DZQvwymUcLw atau <iframe src="..."></iframe>'}
                className="font-mono text-xs leading-relaxed"
                required
              />
              {parsedYouTube ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-medium">Embed valid</span>
                  <Badge variant="outline" className="border-emerald-500/40 bg-background/80 font-mono text-[11px]">
                    ID: {parsedYouTube.videoId}
                  </Badge>
                  <span className="truncate font-mono text-[11px] text-muted-foreground">
                    {parsedYouTube.embedUrl}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>Link atau kode iframe YouTube belum valid.</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="youtube_watch_url" className="flex items-center gap-1.5">
                  <Link2 className="size-3.5 text-muted-foreground" />
                  <span>Link URL Tombol &quot;Tonton di YouTube&quot; (Opsional)</span>
                </Label>
                {(parsedYouTube || watchUrlInput) && (
                  <ButtonGroup aria-label="Aksi cepat URL YouTube">
                    {parsedYouTube && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setWatchUrlInput(parsedYouTube.watchUrl)}
                        className="text-[11px]"
                      >
                        Ikuti Video Embed
                      </Button>
                    )}
                    {watchUrlInput && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setWatchUrlInput('')}
                        className="text-[11px] text-muted-foreground"
                      >
                        Kosongkan
                      </Button>
                    )}
                  </ButtonGroup>
                )}
              </div>
              <Input
                id="youtube_watch_url"
                name="youtube_watch_url"
                type="url"
                value={watchUrlInput}
                onChange={(e) => setWatchUrlInput(e.target.value)}
                maxLength={500}
                placeholder="https://www.youtube.com/watch?v=... atau https://www.youtube.com/@channel"
                className="font-mono text-xs"
              />
              {trimmedWatchUrl === '' ? (
                <p className="text-[11px] text-muted-foreground">
                  Kosong = otomatis mengarah ke video embed di atas (
                  <span className="font-mono">{parsedYouTube?.watchUrl ?? savedContent.watchUrl}</span>
                  ).
                </p>
              ) : normalizedCustomWatchUrl ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-medium">URL tombol valid:</span>
                  <span className="truncate font-mono text-[11px] text-muted-foreground">
                    {normalizedCustomWatchUrl}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-1.5 text-xs text-destructive">
                  <AlertCircle className="size-3.5 shrink-0" />
                  <span>
                    URL harus berupa tautan YouTube yang valid (youtube.com atau youtu.be).
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="video_title">Judul Video</Label>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {title.trim().length}/160
                </span>
              </div>
              <Input
                id="video_title"
                name="video_title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
                placeholder="Contoh: THANKS THE MEMORIES || LAST CHAPTER SIXCLASS 2026"
                required
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="video_description">Deskripsi Video</Label>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {description.trim().length}/1000
                </span>
              </div>
              <Textarea
                id="video_description"
                name="video_description"
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
                placeholder="Tuliskan ringkasan singkat video yang ditampilkan di samping player beranda..."
                required
              />
            </div>
          </CardContent>

          <CardFooter className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
            <Button type="button" variant="outline" onClick={handleReset} disabled={isPending}>
              <RotateCcw className="size-4" />
              <span>Reset</span>
            </Button>
            <Button type="submit" disabled={isPending || !parsedYouTube || !isWatchUrlValid}>
              <Save className="size-4" />
              <span>{isPending ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
            </Button>
          </CardFooter>
        </form>
      </Card>

      {/* Kolom Pratinjau Langsung */}
      <Card className="border-border/80 xl:col-span-5">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base font-semibold">Pratinjau Langsung</CardTitle>
            <Button asChild variant="outline" size="sm" className="h-8 text-xs">
              <Link href="/" target="_blank" rel="noopener noreferrer">
                <span>Buka Beranda</span>
                <ExternalLink className="size-3.5" />
              </Link>
            </Button>
          </div>
          <CardDescription className="text-xs">
            Tampilan kartu Informasi Terkini di halaman beranda publik. Klik tombol play untuk menguji embed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 rounded-xl border border-border/80 bg-muted/20 p-3 sm:p-4">
            <div className="relative aspect-video overflow-hidden rounded-lg border border-border/80 bg-muted">
              <YoutubeFacade videoId={previewVideoId} title={previewTitle} />
            </div>
            <div className="space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                Informasi Terkini
              </span>
              <h3 className="text-lg font-bold tracking-tight text-foreground">
                Informasi Terkini SDIT Fajar
              </h3>
              <h4 className="text-sm font-semibold text-foreground">{previewTitle}</h4>
              <p className="whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
                {previewDescription}
              </p>
              <div className="space-y-1.5 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Button asChild variant="outline" size="sm" className="text-xs font-semibold">
                    <a
                      href={previewWatchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5"
                    >
                      <PlayCircle className="size-3.5" />
                      <span>Tonton di YouTube</span>
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="text-xs font-semibold">
                    <a
                      href={YOUTUBE_CHANNEL_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="size-3.5 shrink-0 fill-red-600 dark:fill-red-500"
                        aria-hidden="true"
                      >
                        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                      </svg>
                      <span>Profil YouTube SDIT Fajar</span>
                    </a>
                  </Button>
                </div>
                <p className="truncate font-mono text-[10px] text-muted-foreground">
                  Tujuan: {previewWatchUrl}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
