import sharp from "sharp";
import { markdownToPlainText } from "@/lib/markdown";
import { createAdminClient } from "@/lib/supabase/admin";
import { isPathInFolder } from "@/lib/supabase/storage";

export const NEWS_OG_SIZE = { width: 1200, height: 630 } as const;

/** Target aman di bawah batas ukuran thumbnail WhatsApp (~300 KB). */
export const MAX_WHATSAPP_OG_BYTES = 280 * 1024;
export const MAX_COVER_DOWNLOAD_BYTES = 8 * 1024 * 1024;

export function firstParagraph(content: string): string {
  return markdownToPlainText(content).trim().split(/\n\n+/)[0] ?? "";
}

export function summarizeText(text: string, max = 158): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= max) return normalized;
  const sliced = normalized.slice(0, max);
  const wordSafe = sliced.replace(/\s+\S*$/, "");
  return `${wordSafe || sliced}…`;
}

export function buildNewsDescription({
  excerpt,
  content,
}: {
  excerpt?: string;
  content: string;
}): string {
  const raw =
    excerpt?.trim() ||
    firstParagraph(content) ||
    "Warta resmi kegiatan dan prestasi SDIT Fajar Depok.";
  return summarizeText(raw, 158);
}

/**
 * Deskripsi khusus Open Graph / WhatsApp yang diawali tanggal rilis agar
 * tanggal terbit tampil langsung di kartu pratinjau chat WhatsApp.
 */
export function buildNewsOgDescription({
  date,
  excerpt,
  content,
}: {
  date?: string;
  excerpt?: string;
  content: string;
}): string {
  const base = buildNewsDescription({ excerpt, content });
  const cleanDate = date?.trim();
  const combined =
    cleanDate && cleanDate !== "Terbaru" ? `${cleanDate} — ${base}` : base;
  return summarizeText(combined, 160);
}

/** Token versi pendek untuk cache-busting query `?v=...` pada URL OG image. */
export function getNewsOgVersion({
  updatedAt,
  publishedAt,
  coverUrl,
}: {
  updatedAt?: string;
  publishedAt?: string;
  coverUrl?: string;
}): string {
  const parsed = Date.parse(updatedAt ?? publishedAt ?? "");
  const stamp = Number.isFinite(parsed) ? Math.floor(parsed / 1000) : 1;
  return `${stamp}-${coverUrl ? "c" : "n"}`;
}

/** Validasi origin cover URL untuk mencegah SSRF saat fetch fallback. */
export function isAllowedCoverUrl(
  rawUrl: string,
  supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL,
): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return false;
  }

  if (supabaseUrl) {
    try {
      const sbUrl = new URL(supabaseUrl);
      const isAllowedSbProtocol =
        sbUrl.protocol === "https:" || process.env.NODE_ENV !== "production";
      if (
        isAllowedSbProtocol &&
        url.origin === sbUrl.origin &&
        url.pathname.startsWith("/storage/v1/object/public/")
      ) {
        return true;
      }
    } catch {
      // Abaikan env supabaseUrl tidak valid
    }
  }

  if (url.protocol === "https:" && url.hostname === "images.unsplash.com") {
    return true;
  }

  return false;
}

/**
 * Mengolah Foto Cover Berita menjadi JPEG progresif 1200x630 (< 280 KB)
 * agar kompatibel dan cepat dirender di preview WhatsApp & media sosial.
 */
export async function processCoverToOgJpeg(
  input: Buffer | Uint8Array,
): Promise<Buffer> {
  const qualities = [82, 68, 55] as const;
  let lastBuffer: Buffer | null = null;

  for (const quality of qualities) {
    const buffer = await sharp(input, { failOn: "none" })
      .rotate()
      .resize(NEWS_OG_SIZE.width, NEWS_OG_SIZE.height, {
        fit: "cover",
        position: "attention",
      })
      .jpeg({ quality, progressive: true, mozjpeg: true })
      .toBuffer();

    lastBuffer = buffer;
    if (buffer.byteLength <= MAX_WHATSAPP_OG_BYTES) {
      return buffer;
    }
  }

  return lastBuffer!;
}

/** Mengonversi PNG hasil ImageResponse fallback menjadi JPEG progresif. */
export async function convertPngToOgJpeg(
  input: Buffer | Uint8Array,
): Promise<Buffer> {
  return sharp(input)
    .jpeg({ quality: 85, progressive: true, mozjpeg: true })
    .toBuffer();
}

/**
 * Mengunduh buffer Foto Cover dari Supabase Storage (`coverPath`) atau fallback
 * ke `fetch(coverUrl)` yang sudah tervalidasi origin-nya.
 */
export async function loadNewsCoverBuffer({
  coverPath,
  coverUrl,
}: {
  coverPath?: string;
  coverUrl?: string;
}): Promise<Buffer | null> {
  try {
    if (coverPath && isPathInFolder(coverPath, "news")) {
      const supabase = createAdminClient();
      const { data, error } = await supabase.storage
        .from("images")
        .download(coverPath);

      if (!error && data) {
        const buffer = Buffer.from(await data.arrayBuffer());
        if (
          buffer.byteLength > 0 &&
          buffer.byteLength <= MAX_COVER_DOWNLOAD_BYTES
        ) {
          return buffer;
        }
      }
    }

    if (coverUrl && isAllowedCoverUrl(coverUrl)) {
      const res = await fetch(coverUrl, {
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
        redirect: "error",
      });
      if (!res.ok) return null;

      const contentLength = Number(res.headers.get("content-length") ?? "0");
      if (
        Number.isFinite(contentLength) &&
        contentLength > MAX_COVER_DOWNLOAD_BYTES
      ) {
        return null;
      }

      const buffer = Buffer.from(await res.arrayBuffer());
      if (
        buffer.byteLength > 0 &&
        buffer.byteLength <= MAX_COVER_DOWNLOAD_BYTES
      ) {
        return buffer;
      }
    }
  } catch {
    return null;
  }

  return null;
}
