import { getPublicNewsBySlug } from "@/lib/data/news";
import { ogCard } from "@/lib/seo/og-card";
import {
  convertPngToOgJpeg,
  loadNewsCoverBuffer,
  processCoverToOgJpeg,
} from "@/lib/seo/news-og";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const article = await getPublicNewsBySlug(slug);
  if (!article) {
    return new Response("Not Found", { status: 404 });
  }

  let jpegBuffer: Buffer | null = null;
  const rawCover = await loadNewsCoverBuffer({
    coverPath: article.coverPath,
    coverUrl: article.coverUrl,
  });

  if (rawCover) {
    try {
      jpegBuffer = await processCoverToOgJpeg(rawCover);
    } catch {
      jpegBuffer = null;
    }
  }

  if (!jpegBuffer) {
    const fallbackCard = ogCard({
      title: article.title,
      kicker: `Berita • ${article.category}`,
      date: article.date,
    });
    const pngBuffer = Buffer.from(await fallbackCard.arrayBuffer());
    jpegBuffer = await convertPngToOgJpeg(pngBuffer);
  }

  return new Response(new Uint8Array(jpegBuffer), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control":
        "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
