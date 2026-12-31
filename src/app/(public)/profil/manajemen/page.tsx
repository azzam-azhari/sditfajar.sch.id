import * as React from "react";
import Link from "next/link";
import { Award, BookOpen, UserRound } from "lucide-react";
import { pageMeta } from "@/lib/seo/site";
import { getPublicManagementProfile } from "@/lib/data/management-profile";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/page-header";

export const metadata = pageMeta({
  title: "Manajemen, Yayasan & Dewan Guru",
  description:
    "Susunan pimpinan sekolah, dewan pembina yayasan, dan jajaran guru SDIT Fajar, SD Islam Terpadu di Tapos, Depok.",
  path: "/profil/manajemen",
});

export default async function ManajemenPage() {
  const { settings, leaders, teachers } = await getPublicManagementProfile();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-12">
      <PageHeader
        title={settings.pageTitle}
        badge={settings.pageBadge}
        description={settings.pageDescription}
      >
        <Button asChild variant="outline" size="sm" className="text-xs">
          <Link href="/profil">Profil & Visi Misi</Link>
        </Button>
        <Button asChild variant="outline" size="sm" className="text-xs">
          <Link href="/profil/sejarah">Sejarah Sekolah</Link>
        </Button>
      </PageHeader>

      {/* Pimpinan Inti */}
      <section className="space-y-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            {settings.leadersEyebrow}
          </span>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-foreground mt-1">
            {settings.leadersTitle}
          </h2>
        </div>

        {leaders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/80 bg-card p-8 text-center text-sm text-muted-foreground">
            Data pimpinan sekolah sedang diperbarui.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {leaders.map((leader) => (
              <div
                key={leader.id}
                className="flex gap-4 sm:gap-5 rounded-xl border border-border/80 bg-card p-5 sm:p-6 transition-all hover:border-foreground/20 hover:shadow-xs"
              >
                <div className="relative w-20 sm:w-28 aspect-[3/4] shrink-0 overflow-hidden rounded-lg border border-border/60 bg-muted">
                  {leader.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={leader.photoUrl}
                      alt={`Foto ${leader.name}`}
                      loading="lazy"
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 via-primary/5 to-transparent">
                      <UserRound
                        className="h-9 w-9 text-primary/45"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-3">
                  <div>
                    <span className="inline-block text-[11px] font-semibold text-primary uppercase tracking-wider bg-primary/10 px-2.5 py-0.5 rounded-full border border-primary/20">
                      {leader.roleTitle}
                    </span>
                    <h3 className="text-base font-bold text-foreground mt-2">
                      {leader.name}
                    </h3>
                  </div>

                  {leader.education && (
                    <div className="text-xs text-muted-foreground font-mono bg-muted/30 p-2 rounded border border-border/50">
                      {leader.education}
                    </div>
                  )}

                  {leader.description && (
                    <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-line">
                      {leader.description}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Dewan Pengajar */}
      <section className="space-y-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            {settings.teachersEyebrow}
          </span>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-foreground mt-1">
            {settings.teachersTitle}
          </h2>
          {settings.teachersSubtitle && (
            <p className="text-xs text-muted-foreground mt-1">
              {settings.teachersSubtitle}
            </p>
          )}
        </div>

        {teachers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/80 bg-card p-8 text-center text-sm text-muted-foreground">
            Data dewan guru sedang diperbarui.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {teachers.map((teacher) => (
              <div
                key={teacher.id}
                className="flex items-center gap-3.5 rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-foreground/20 hover:shadow-xs"
              >
                <div className="relative w-14 aspect-[3/4] shrink-0 overflow-hidden rounded-lg border border-border/60 bg-muted">
                  {teacher.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={teacher.photoUrl}
                      alt={`Foto ${teacher.name}`}
                      loading="lazy"
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 via-primary/5 to-transparent">
                      <UserRound
                        className="h-6 w-6 text-primary/45"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="font-semibold text-xs sm:text-sm text-foreground leading-snug">
                    {teacher.name}
                  </div>
                  <div className="text-[11px] text-muted-foreground flex items-start gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                    <span>{teacher.roleTitle}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Komitmen Pendidik */}
      <section className="rounded-2xl border border-primary/20 bg-primary/5 p-6 md:p-8 space-y-3">
        <h3 className="text-base font-bold text-foreground flex items-center gap-2">
          <Award className="h-5 w-5 text-primary" />
          {settings.commitmentTitle}
        </h3>
        <p className="text-xs md:text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
          {settings.commitmentDescription}
        </p>
      </section>
    </div>
  );
}
