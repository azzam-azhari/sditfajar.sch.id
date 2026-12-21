"use client";

import * as React from "react";
import {
  Share2,
  Check,
  Copy,
  MessageCircle,
  Send,
  Mail,
  Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";

interface ShareButtonProps {
  title?: string;
  date?: string;
  coverUrl?: string;
  url?: string;
}

type Target = {
  name: string;
  className: string;
  icon: React.ReactNode;
  href: (url: string, text: string, date?: string) => string;
};

const Glyph = ({ children }: { children: string }) => (
  <span className="text-sm font-bold leading-none">{children}</span>
);

const TARGETS: Target[] = [
  {
    name: "WhatsApp",
    className: "bg-[#25D366] text-white",
    icon: <MessageCircle className="size-5" />,
    href: (u, t, d) =>
      `https://wa.me/?text=${encodeURIComponent(
        d ? `*${t}*\n${d}\n\n${u}` : `*${t}*\n\n${u}`,
      )}`,
  },
  {
    name: "Facebook",
    className: "bg-[#1877F2] text-white",
    icon: <Glyph>f</Glyph>,
    href: (u) =>
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`,
  },
  {
    name: "X",
    className: "bg-black text-white dark:bg-white dark:text-black",
    icon: <Glyph>𝕏</Glyph>,
    href: (u, t) =>
      `https://twitter.com/intent/tweet?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`,
  },
  {
    name: "Telegram",
    className: "bg-[#229ED9] text-white",
    icon: <Send className="size-5" />,
    href: (u, t, d) =>
      `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(
        d ? `${t} (${d})` : t,
      )}`,
  },
  {
    name: "LinkedIn",
    className: "bg-[#0A66C2] text-white",
    icon: <Glyph>in</Glyph>,
    href: (u) =>
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}`,
  },
  {
    name: "Email",
    className: "bg-muted text-foreground",
    icon: <Mail className="size-5" />,
    href: (u, t, d) =>
      `mailto:?subject=${encodeURIComponent(t)}&body=${encodeURIComponent(
        d ? `${t}\n${d}\n\n${u}` : `${t}\n\n${u}`,
      )}`,
  },
];

export function ShareButton({ title, date, coverUrl, url }: ShareButtonProps) {
  const [copied, setCopied] = React.useState(false);
  const [targetUrl, setTargetUrl] = React.useState(url ?? "");
  const text = title ?? "Berita SDIT Fajar";
  const releaseDate = date && date !== "Terbaru" ? date : undefined;

  // URL halaman baru dibaca saat dialog dibuka (event), bukan di effect.
  const handleOpenChange = (open: boolean) => {
    if (open && !url) {
      setTargetUrl(`${window.location.origin}${window.location.pathname}`);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      toast.success("Tautan artikel berhasil disalin!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Gagal menyalin tautan.");
    }
  };

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
        >
          <Share2 className="h-3.5 w-3.5 text-muted-foreground" />
          <span>Share</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md overflow-hidden p-5 sm:p-6">
        <DialogHeader className="text-left pr-6 space-y-1">
          <DialogTitle>Bagikan Berita</DialogTitle>
          <DialogDescription>
            Bagikan tautan berita ini ke media sosial atau salin tautannya.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-w-0 items-center gap-3 rounded-lg border border-border/80 bg-muted/30 p-3">
          {coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverUrl}
              alt={text}
              className="h-14 w-20 shrink-0 rounded-md border border-border/60 object-cover"
            />
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <p className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
              {text}
            </p>
            {releaseDate && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="size-3 shrink-0" />
                <span className="truncate">{releaseDate}</span>
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {TARGETS.map((t) => (
            <a
              key={t.name}
              href={t.href(targetUrl, text, releaseDate)}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex min-w-0 flex-col items-center gap-2 rounded-xl border border-transparent px-2 py-3 text-center transition-colors hover:border-border/80 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                className={`flex size-11 items-center justify-center rounded-full transition-transform group-hover:scale-105 ${t.className}`}
              >
                {t.icon}
              </span>
              <span className="text-xs font-medium text-foreground">
                {t.name}
              </span>
            </a>
          ))}
        </div>

        <div className="min-w-0 space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">
            Atau salin tautan
          </p>
          <div className="flex w-full min-w-0 items-center gap-2 rounded-lg border border-border bg-muted/40 p-1.5 pl-3">
            <span
              className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground select-all"
              title={targetUrl}
            >
              {targetUrl}
            </span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleCopy}
              className="h-8 shrink-0 gap-1.5 px-3 text-xs"
            >
              {copied ? (
                <Check className="size-3.5 text-primary" />
              ) : (
                <Copy className="size-3.5" />
              )}
              {copied ? "Tersalin" : "Salin"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
