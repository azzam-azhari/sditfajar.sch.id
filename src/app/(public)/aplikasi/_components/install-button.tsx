"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Download, ExternalLink, MoreVertical, PlusSquare, Share } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { registerServiceWorker } from "@/components/common/service-worker-register";

/** Event non-standar Chromium; belum ada di lib.dom TypeScript. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type Mode = "loading" | "prompt" | "installed" | "ios" | "manual";

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // Safari iOS
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  const ua = navigator.userAgent;
  // iPadOS 13+ mengaku sebagai Mac; bedakan lewat dukungan layar sentuh.
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

export function InstallButton() {
  const [mode, setMode] = React.useState<Mode>("loading");
  const deferred = React.useRef<BeforeInstallPromptEvent | null>(null);

  React.useEffect(() => {
    registerServiceWorker();
    const standalone = isStandalone();

    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferred.current = e as BeforeInstallPromptEvent;
      setMode("prompt");
    };
    const onInstalled = () => {
      deferred.current = null;
      setMode("installed");
      toast.success("Aplikasi berhasil diinstall.");
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    // Bila browser tidak mengirim beforeinstallprompt (iOS, Firefox, sudah terpasang, dll.), tampilkan panduan manual.
    // Dibuka dari aplikasi terpasang → langsung "installed".
    const fallback = window.setTimeout(
      () => {
        if (standalone) setMode("installed");
        else if (!deferred.current) setMode(isIos() ? "ios" : "manual");
      },
      standalone ? 0 : 1500,
    );

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.clearTimeout(fallback);
    };
  }, []);

  async function handleInstall() {
    const event = deferred.current;
    if (!event) return;
    await event.prompt();
    const { outcome } = await event.userChoice;
    // Prompt hanya bisa dipakai sekali.
    deferred.current = null;
    if (outcome === "dismissed") {
      toast.info("Install dibatalkan. Anda bisa mencobanya lagi lewat menu browser.");
      setMode(isIos() ? "ios" : "manual");
    }
  }

  if (mode === "loading") {
    return <div className="h-11 w-full max-w-xs animate-pulse rounded-md bg-muted" aria-hidden />;
  }

  if (mode === "installed") {
    return (
      <div className="flex flex-col items-center gap-3">
        <p className="flex items-center gap-2 text-sm font-medium text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4" />
          Aplikasi sudah terpasang di perangkat ini
        </p>
        <Button asChild size="lg" className="h-11 px-6">
          <Link href="/dashboard">
            <ExternalLink className="h-4 w-4" />
            Buka Aplikasi
          </Link>
        </Button>
      </div>
    );
  }

  if (mode === "prompt") {
    return (
      <Button size="lg" className="h-11 px-6 font-semibold" onClick={handleInstall}>
        <Download className="h-4 w-4" />
        Install Aplikasi
      </Button>
    );
  }

  const steps =
    mode === "ios"
      ? [
          { icon: Share, text: "Buka halaman ini di Safari, lalu ketuk tombol Bagikan (Share)." },
          { icon: PlusSquare, text: 'Gulir ke bawah dan pilih "Tambah ke Layar Utama".' },
          { icon: CheckCircle2, text: 'Ketuk "Tambah". Ikon SDIT Fajar akan muncul di layar utama.' },
        ]
      : [
          { icon: MoreVertical, text: "Buka menu browser (ikon titik tiga) di pojok kanan atas." },
          { icon: Download, text: 'Pilih "Install aplikasi" atau "Tambahkan ke layar utama".' },
          { icon: CheckCircle2, text: "Konfirmasi, lalu buka aplikasi dari layar utama / desktop." },
        ];

  return (
    <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 text-left shadow-xs">
      <p className="mb-4 text-sm font-semibold text-foreground">
        {mode === "ios" ? "Cara install di iPhone / iPad" : "Cara install aplikasi"}
      </p>
      <ol className="space-y-3">
        {steps.map((step, i) => (
          <li key={i} className="flex items-start gap-3 text-sm text-muted-foreground">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {i + 1}
            </span>
            <span className="flex-1 leading-relaxed">
              <step.icon className="mr-1.5 inline h-4 w-4 align-[-3px] text-foreground" />
              {step.text}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
