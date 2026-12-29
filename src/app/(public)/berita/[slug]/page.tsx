import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, Clock, ArrowLeft, ArrowRight, Newspaper } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { NewsContent } from "@/components/common/news-content";
import { StatusBadge } from "@/components/common/status-badge";
import { markdownToPlainText } from "@/lib/markdown";
import { getPublicNewsBySlug, getPublicNewsList } from "@/lib/data/news";
import { ShareButton } from "../_components/share-button";
import { pageMeta, absoluteUrl, SITE_URL } from "@/lib/seo/site";
import {
  buildNewsDescription,
  buildNewsOgDescription,
  getNewsOgVersion,
  NEWS_OG_SIZE,
} from "@/lib/seo/news-og";
import { JsonLd, breadcrumbSchema } from "@/components/seo/json-ld";

// Slug dibaca dari URL; render memblokir sampai data artikel tersedia (pola sama dengan halaman dinamis lain).
export const instant = false;

interface DetailBeritaPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: DetailBeritaPageProps) {
  const { slug } = await params;
  const article = await getPublicNewsBySlug(slug);
  if (!article) notFound();
  const description = buildNewsDescription({
    excerpt: article.excerpt,
    content: article.content,
  });
  const ogDescription = buildNewsOgDescription({
    date: article.date,
    excerpt: article.excerpt,
    content: article.content,
  });
  const version = getNewsOgVersion(article);
  const ogImagePath = `/berita/${slug}/og.jpg?v=${version}`;
  const ogImageAbsolute = absoluteUrl(ogImagePath);
  return pageMeta({
    title: article.title,
    description,
    ogDescription,
    ogImages: [
      {
        url: ogImagePath,
        ...(ogImageAbsolute.startsWith("https://")
          ? { secureUrl: ogImageAbsolute }
          : {}),
        width: NEWS_OG_SIZE.width,
        height: NEWS_OG_SIZE.height,
        type: "image/jpeg",
        alt: article.title,
      },
    ],
    path: `/berita/${slug}`,
    type: "article",
    publishedTime: article.publishedAt,
    authors: [article.author],
  });
}

export default async function DetailBeritaPage({ params }: DetailBeritaPageProps) {
  const { slug } = await params;
  const [article, allNews] = await Promise.all([getPublicNewsBySlug(slug), getPublicNewsList()]);
  if (!article) notFound();
  const otherNews = allNews.filter((n) => n.slug !== slug).slice(0, 5);
  const wordCount = markdownToPlainText(article.content).split(/\s+/).length;
  const readMinutes = Math.max(1, Math.round(wordCount / 200));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "NewsArticle",
            headline: article.title,
            description: buildNewsDescription({
              excerpt: article.excerpt,
              content: article.content,
            }),
            mainEntityOfPage: absoluteUrl(`/berita/${slug}`),
            image: article.coverUrl
              ? [article.coverUrl, absoluteUrl(`/berita/${slug}/og.jpg`)]
              : absoluteUrl(`/berita/${slug}/og.jpg`),
            ...(article.publishedAt ? { datePublished: article.publishedAt } : {}),
            author: { "@type": "Person", name: article.author },
            publisher: { "@id": `${SITE_URL}/#school` },
            inLanguage: "id-ID",
          },
          breadcrumbSchema([
            { name: "Beranda", path: "/" },
            { name: "Berita", path: "/berita" },
            { name: article.title, path: `/berita/${slug}` },
          ]),
        ]}
      />
      <Breadcrumb className="mb-8">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/">Beranda</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/berita">Berita</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="hidden sm:block" />
          <BreadcrumbItem className="hidden min-w-0 sm:inline-flex">
            <BreadcrumbPage className="max-w-xs truncate">{article.title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Artikel */}
        <article className="min-w-0 lg:col-span-8">
          {article.coverUrl && (
            <div className="mb-6 overflow-hidden rounded-xl border border-border/60 bg-muted/20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={article.coverUrl} alt={article.title} className="aspect-video w-full object-cover" />
            </div>
          )}
          <header className="space-y-5 border-b border-border/80 pb-6">
            <StatusBadge status={article.category} variant="info" />
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">
              {article.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-muted-foreground">
              <span>
                Penulis: <span className="font-medium text-foreground">{article.author}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                {article.date}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4" />
                {readMinutes} menit baca
              </span>
            </div>
          </header>

          <NewsContent
            content={article.content}
            className="py-8 text-base leading-8 [&>p:first-child]:text-lg [&>p:first-child]:text-foreground"
          />

          <footer className="space-y-5 border-t border-border/80 pt-6">
            <div className="flex flex-wrap items-center gap-2">
              {article.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground"
                >
                  #{tag}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
                <Link href="/berita">
                  <ArrowLeft className="h-4 w-4" />
                  Kembali ke Indeks Berita
                </Link>
              </Button>
              <ShareButton
                title={article.title}
                date={article.date}
                coverUrl={article.coverUrl}
              />
            </div>
          </footer>
        </article>

        {/* Berita lainnya */}
        <aside className="lg:col-span-4">
          <div className="rounded-xl border border-border/80 bg-card shadow-xs lg:sticky lg:top-24">
            <div className="flex items-center gap-2 border-b border-border/80 px-5 py-4">
              <Newspaper className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">Berita Lainnya</h2>
            </div>
            {otherNews.length > 0 ? (
              <ul className="divide-y divide-border/60">
                {otherNews.map((news) => (
                  <li key={news.slug}>
                    <Link
                      href={`/berita/${news.slug}`}
                      className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40 sm:px-5 sm:py-4"
                    >
                      <div className="relative aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-lg border border-border/60 bg-muted/30 xl:w-24">
                        {news.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={news.coverUrl}
                            alt=""
                            loading="lazy"
                            className="size-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex size-full items-center justify-center text-muted-foreground/70">
                            <Newspaper className="size-5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <span className="block text-[11px] font-medium uppercase tracking-wide text-primary">
                          {news.category}
                        </span>
                        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
                          {news.title}
                        </h3>
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Calendar className="h-3 w-3 shrink-0" />
                          <span className="truncate">{news.date}</span>
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted-foreground">Belum ada berita lain.</p>
            )}
            <div className="border-t border-border/80 p-4">
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link href="/berita">
                  Lihat Semua Berita
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
