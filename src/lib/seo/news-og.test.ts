import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildNewsDescription,
  buildNewsOgDescription,
  getNewsOgVersion,
  isAllowedCoverUrl,
  loadNewsCoverBuffer,
  MAX_WHATSAPP_OG_BYTES,
  NEWS_OG_SIZE,
  processCoverToOgJpeg,
} from "./news-og";

describe("news-og helpers", () => {
  describe("buildNewsDescription", () => {
    it("memprioritaskan excerpt jika tersedia", () => {
      const desc = buildNewsDescription({
        excerpt: "Ringkasan khusus dari editor.",
        content: "Paragraf pertama panjang dari konten berita.",
      });
      expect(desc).toBe("Ringkasan khusus dari editor.");
    });

    it("mengambil paragraf pertama markdown jika excerpt kosong", () => {
      const desc = buildNewsDescription({
        excerpt: "   ",
        content: "**Judul** kegiatan *hari ini*.\n\nParagraf kedua tidak diambil.",
      });
      expect(desc).toBe("Judul kegiatan hari ini.");
    });

    it("memakai fallback default jika excerpt dan content kosong", () => {
      expect(buildNewsDescription({ content: "" })).toBe(
        "Warta resmi kegiatan dan prestasi SDIT Fajar Depok.",
      );
    });

    it("memotong deskripsi panjang di batas kata dengan elipsis", () => {
      const long = Array(40).fill("kegiatan").join(" ");
      const desc = buildNewsDescription({ excerpt: long, content: "" });
      expect(desc.endsWith("…")).toBe(true);
      expect(desc.length).toBeLessThanOrEqual(159);
    });
  });

  describe("buildNewsOgDescription", () => {
    it("menyertakan tanggal rilis di awal deskripsi OG", () => {
      const ogDesc = buildNewsOgDescription({
        date: "Senin, 21 Desember 2026",
        excerpt: "Pembagian rapor semester ganjil berjalan lancar.",
        content: "",
      });
      expect(ogDesc).toBe(
        "Senin, 21 Desember 2026 — Pembagian rapor semester ganjil berjalan lancar.",
      );
    });

    it("melewati label 'Terbaru' dan menjaga batas panjang", () => {
      expect(
        buildNewsOgDescription({
          date: "Terbaru",
          excerpt: "Berita sekolah.",
          content: "",
        }),
      ).toBe("Berita sekolah.");

      const long = Array(40).fill("informasi").join(" ");
      const ogDesc = buildNewsOgDescription({
        date: "Senin, 21 Desember 2026",
        excerpt: long,
        content: "",
      });
      expect(ogDesc.startsWith("Senin, 21 Desember 2026 — ")).toBe(true);
      expect(ogDesc.endsWith("…")).toBe(true);
      expect(ogDesc.length).toBeLessThanOrEqual(161);
    });
  });

  describe("getNewsOgVersion", () => {
    it("berubah ketika updatedAt atau keberadaan cover berubah", () => {
      const v1 = getNewsOgVersion({
        updatedAt: "2026-12-21T10:00:00.000Z",
        coverUrl: "https://example.supabase.co/storage/v1/object/public/images/news/1/a.jpg",
      });
      const v2 = getNewsOgVersion({
        updatedAt: "2026-12-21T10:05:00.000Z",
        coverUrl: "https://example.supabase.co/storage/v1/object/public/images/news/1/a.jpg",
      });
      const v3 = getNewsOgVersion({
        updatedAt: "2026-12-21T10:05:00.000Z",
      });

      expect(v1).not.toBe(v2);
      expect(v2).not.toBe(v3);
      expect(v1.endsWith("-c")).toBe(true);
      expect(v3.endsWith("-n")).toBe(true);
    });
  });

  describe("isAllowedCoverUrl", () => {
    const sb = "https://abcxyz.supabase.co";

    it("mengizinkan URL public storage Supabase proyek dan Unsplash HTTPS", () => {
      expect(
        isAllowedCoverUrl(
          "https://abcxyz.supabase.co/storage/v1/object/public/images/news/1/cover.jpg",
          sb,
        ),
      ).toBe(true);
      expect(
        isAllowedCoverUrl("https://images.unsplash.com/photo-12345", sb),
      ).toBe(true);
    });

    it("menolak path non-public, loopback, metadata IP, dan domain asing", () => {
      expect(
        isAllowedCoverUrl(
          "https://abcxyz.supabase.co/storage/v1/object/sign/images/secret.jpg",
          sb,
        ),
      ).toBe(false);
      expect(isAllowedCoverUrl("http://127.0.0.1:8080/cover.jpg", sb)).toBe(
        false,
      );
      expect(
        isAllowedCoverUrl("http://169.254.169.254/latest/meta-data/", sb),
      ).toBe(false);
      expect(isAllowedCoverUrl("https://evil.example.com/a.jpg", sb)).toBe(
        false,
      );
      expect(isAllowedCoverUrl("not-a-url", sb)).toBe(false);
    });

    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("menolak URL Supabase HTTP saat NODE_ENV=production", () => {
      vi.stubEnv("NODE_ENV", "production");
      expect(
        isAllowedCoverUrl(
          "http://abcxyz.supabase.co/storage/v1/object/public/images/news/1/cover.jpg",
          "http://abcxyz.supabase.co",
        ),
      ).toBe(false);
    });

    it("menolak coverPath dengan traversal (..) di loadNewsCoverBuffer", async () => {
      expect(
        await loadNewsCoverBuffer({ coverPath: "news/../school/logo" }),
      ).toBeNull();
    });
  });

  describe("processCoverToOgJpeg", () => {
    it("mengonversi PNG portrait menjadi JPEG 1200x630 <= 280 KB", async () => {
      const pngBuffer = await sharp({
        create: {
          width: 1600,
          height: 2000,
          channels: 4,
          background: { r: 16, g: 185, b: 129, alpha: 1 },
        },
      })
        .png()
        .toBuffer();

      const out = await processCoverToOgJpeg(pngBuffer);
      const meta = await sharp(out).metadata();

      expect(meta.format).toBe("jpeg");
      expect(meta.width).toBe(NEWS_OG_SIZE.width);
      expect(meta.height).toBe(NEWS_OG_SIZE.height);
      expect(out.byteLength).toBeGreaterThan(0);
      expect(out.byteLength).toBeLessThanOrEqual(MAX_WHATSAPP_OG_BYTES);
    });

    it("mengonversi WebP landscape menjadi JPEG 1200x630 <= 280 KB", async () => {
      const webpBuffer = await sharp({
        create: {
          width: 1500,
          height: 900,
          channels: 3,
          background: { r: 6, g: 78, b: 59 },
        },
      })
        .webp()
        .toBuffer();

      const out = await processCoverToOgJpeg(webpBuffer);
      const meta = await sharp(out).metadata();

      expect(meta.format).toBe("jpeg");
      expect(meta.width).toBe(NEWS_OG_SIZE.width);
      expect(meta.height).toBe(NEWS_OG_SIZE.height);
      expect(out.byteLength).toBeGreaterThan(0);
      expect(out.byteLength).toBeLessThanOrEqual(MAX_WHATSAPP_OG_BYTES);
    });
  });
});
