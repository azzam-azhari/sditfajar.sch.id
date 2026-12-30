'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BookOpen,
  CalendarSync,
  CheckCircle2,
  Database,
  HardDrive,
  Info,
  LayoutGrid,
  Lock,
  Search,
  ShieldCheck,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import {
  DATABASE_GROUPS,
  DASHBOARD_MODULES,
  DEPLOY_CHECKLIST,
  DEV_COMMANDS,
  OPERATIONAL_SOPS,
  PERIOD_RESET_CORE_PRINCIPLE,
  PERIOD_RESET_SUMMARY,
  PERMISSION_DOCS,
  PROJECT_OVERVIEW,
  PUBLIC_ROUTES,
  ROLE_DOCS,
  SECURITY_LAYERS,
  STORAGE_BUCKETS,
  SUPER_ADMIN_BOUNDARY_NOTE,
  TECH_STACK,
  matchesDocQuery,
  type PeriodResetCategory,
} from '@/lib/docs/project-docs';
import { SectionCard } from '@/components/lms/section-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { cn } from '@/lib/utils';

const TONE_BADGE: Record<PeriodResetCategory['tone'], string> = {
  info: 'border-sky-400/60 bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  warning: 'border-amber-400/60 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  neutral: 'border-border bg-muted/60 text-muted-foreground',
  success: 'border-emerald-400/60 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
};

export function DocumentationClient({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const [query, setQuery] = React.useState('');
  const [activeTab, setActiveTab] = React.useState('ringkasan');

  const trimmed = query.trim();
  const isSearching = trimmed.length > 0;

  const filteredTech = React.useMemo(
    () => TECH_STACK.filter((t) => matchesDocQuery(trimmed, t.name, t.category, t.detail)),
    [trimmed]
  );

  const filteredReset = React.useMemo(
    () =>
      PERIOD_RESET_SUMMARY.map((cat) => {
        const catMatches = matchesDocQuery(trimmed, cat.title, cat.badge, cat.summary);
        const items = catMatches
          ? cat.items
          : cat.items.filter((i) => matchesDocQuery(trimmed, i.module, i.behavior, i.archiveNote));
        return { ...cat, items };
      }).filter((cat) => cat.items.length > 0),
    [trimmed]
  );

  const filteredSops = React.useMemo(
    () =>
      OPERATIONAL_SOPS.filter((s) =>
        matchesDocQuery(trimmed, s.title, s.audience, s.tip, ...s.steps)
      ),
    [trimmed]
  );

  const filteredRoles = React.useMemo(
    () =>
      ROLE_DOCS.filter((r) =>
        matchesDocQuery(trimmed, r.role, r.label, r.identifier, r.initialPassword, r.homePath, r.scope)
      ),
    [trimmed]
  );

  const filteredPermissions = React.useMemo(
    () =>
      PERMISSION_DOCS.filter((p) =>
        matchesDocQuery(trimmed, p.code, p.label, p.defaultHolders, p.routes, p.notes)
      ),
    [trimmed]
  );

  const filteredPublicRoutes = React.useMemo(
    () => PUBLIC_ROUTES.filter((r) => matchesDocQuery(trimmed, r.title, r.href, r.description)),
    [trimmed]
  );

  const filteredDashboardModules = React.useMemo(
    () =>
      DASHBOARD_MODULES.map((g) => {
        const groupMatches = matchesDocQuery(trimmed, g.title);
        const items = groupMatches
          ? g.items
          : g.items.filter((i) => matchesDocQuery(trimmed, i.title, i.href, i.description, ...i.roles));
        return { ...g, items };
      }).filter((g) => g.items.length > 0),
    [trimmed]
  );

  const filteredDbGroups = React.useMemo(
    () =>
      DATABASE_GROUPS.filter((g) => matchesDocQuery(trimmed, g.domain, g.notes, ...g.tables)),
    [trimmed]
  );

  const filteredSecurity = React.useMemo(
    () => SECURITY_LAYERS.filter((s) => matchesDocQuery(trimmed, s.layer, s.detail)),
    [trimmed]
  );

  const filteredBuckets = React.useMemo(
    () => STORAGE_BUCKETS.filter((b) => matchesDocQuery(trimmed, b.name, b.visibility, b.usage)),
    [trimmed]
  );

  const filteredCommands = React.useMemo(
    () => DEV_COMMANDS.filter((c) => matchesDocQuery(trimmed, c.command, c.purpose)),
    [trimmed]
  );

  const filteredChecklist = React.useMemo(
    () => DEPLOY_CHECKLIST.filter((c) => matchesDocQuery(trimmed, c)),
    [trimmed]
  );

  const counts = {
    ringkasan:
      filteredTech.length +
      (matchesDocQuery(trimmed, PROJECT_OVERVIEW.name, PROJECT_OVERVIEW.summary, ...PROJECT_OVERVIEW.flowSteps) ? 1 : 0),
    periode: filteredReset.reduce((n, c) => n + c.items.length, 0) + filteredSops.length,
    akses: filteredRoles.length + filteredPermissions.length,
    fitur: filteredPublicRoutes.length + filteredDashboardModules.reduce((n, g) => n + g.items.length, 0),
    teknis: filteredDbGroups.length + filteredSecurity.length + filteredBuckets.length,
    deploy: filteredCommands.length + filteredChecklist.length,
  };

  const totalMatches = Object.values(counts).reduce((a, b) => a + b, 0);

  const renderOverview = () => (
    <div className="space-y-4">
      <SectionCard title={PROJECT_OVERVIEW.name} description="Ringkasan platform dan alur kerja lintas peran.">
        <p className="text-xs leading-relaxed text-muted-foreground">{PROJECT_OVERVIEW.summary}</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {PROJECT_OVERVIEW.flowSteps.map((step, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2.5 rounded-lg border border-border/80 bg-muted/20 p-3 text-xs"
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-[11px] font-semibold text-primary">
                {idx + 1}
              </span>
              <span className="leading-relaxed text-foreground">{step}</span>
            </div>
          ))}
        </div>
      </SectionCard>

      {filteredTech.length > 0 && (
        <SectionCard title="Arsitektur & Tech Stack" description="Teknologi inti yang digunakan dalam repositori ini.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTech.map((tech) => (
              <div key={tech.name} className="rounded-lg border border-border/80 bg-card p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">{tech.name}</span>
                  <Badge variant="outline" className="text-[10px] shrink-0">
                    {tech.category}
                  </Badge>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">{tech.detail}</p>
              </div>
            ))}
          </div>
        </SectionCard>
      )}
    </div>
  );

  const renderPeriodAndSop = () => (
    <div className="space-y-4">
      <SectionCard
        title="Apa Saja yang Direset Saat Ganti Tahun Ajaran & Semester?"
        description="Ringkasan singkat dampak pergantian periode terhadap setiap modul."
      >
        <div className="flex items-start gap-2.5 rounded-lg border border-emerald-400/50 bg-emerald-50/70 p-3 text-xs text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-200">
          <Info className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div>
            <strong className="font-semibold">Prinsip Utama: </strong>
            {PERIOD_RESET_CORE_PRINCIPLE}
          </div>
        </div>

        <div className="mt-4 space-y-4">
          {filteredReset.map((cat) => (
            <div key={cat.id} className="rounded-xl border border-border/80 bg-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/30 px-3.5 py-2.5">
                <div>
                  <h3 className="text-xs font-semibold text-foreground">{cat.title}</h3>
                  <p className="text-[11px] text-muted-foreground">{cat.summary}</p>
                </div>
                <Badge variant="outline" className={cn('text-[10px] font-mono shrink-0', TONE_BADGE[cat.tone])}>
                  {cat.badge}
                </Badge>
              </div>
              <div className="divide-y divide-border/60">
                {cat.items.map((item) => (
                  <div
                    key={item.module}
                    className="grid gap-1.5 px-3.5 py-2.5 text-xs md:grid-cols-12 md:gap-4"
                  >
                    <div className="font-medium text-foreground md:col-span-3">{item.module}</div>
                    <div className="text-muted-foreground md:col-span-5">{item.behavior}</div>
                    <div className="text-[11px] text-muted-foreground/90 md:col-span-4">{item.archiveNote}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      {filteredSops.length > 0 && (
        <SectionCard
          title="SOP Operasional Sekolah"
          description="Panduan langkah-demi-langkah untuk operasional rutin Admin & Super Admin."
        >
          <Accordion type="multiple" defaultValue={filteredSops.map((s) => s.id)} className="w-full">
            {filteredSops.map((sop) => (
              <AccordionItem key={sop.id} value={sop.id}>
                <AccordionTrigger className="text-xs font-semibold hover:no-underline">
                  <div className="flex flex-wrap items-center gap-2 pr-2">
                    <span>{sop.title}</span>
                    <Badge variant="outline" className="text-[10px] font-normal">
                      {sop.audience}
                    </Badge>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-2.5 pt-1">
                  <ol className="list-decimal space-y-1.5 pl-4 text-xs text-muted-foreground">
                    {sop.steps.map((step, i) => (
                      <li key={i} className="leading-relaxed">
                        {step}
                      </li>
                    ))}
                  </ol>
                  {sop.tip && (
                    <div className="rounded-md border border-border/80 bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
                      <strong className="text-foreground">Catatan: </strong>
                      {sop.tip}
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </SectionCard>
      )}
    </div>
  );

  const renderRolesAndPermissions = () => (
    <div className="space-y-4">
      {filteredRoles.length > 0 && (
        <SectionCard
          title="Peran Pengguna & Aturan Login"
          description="5 role resmi dengan pengenal login dan batasan akses masing-masing."
        >
          <div className="overflow-x-auto rounded-lg border border-border/80">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-muted/60 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5">Role</th>
                  <th className="px-3 py-2.5">Pengenal Login</th>
                  <th className="px-3 py-2.5">Password Awal</th>
                  <th className="px-3 py-2.5">Dashboard</th>
                  <th className="px-3 py-2.5">Cakupan Akses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredRoles.map((r) => (
                  <tr key={r.role} className="align-top">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-semibold text-foreground">{r.label}</div>
                      <div className="font-mono text-[10px] text-muted-foreground">{r.role}</div>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">{r.identifier}</td>
                    <td className="px-3 py-2.5 text-muted-foreground">{r.initialPassword}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-primary whitespace-nowrap">{r.homePath}</td>
                    <td className="px-3 py-2.5 text-muted-foreground leading-relaxed">{r.scope}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-border/80 bg-muted/30 p-3 text-[11px] text-muted-foreground">
            <Lock className="mt-0.5 size-3.5 shrink-0 text-primary" />
            <span>{SUPER_ADMIN_BOUNDARY_NOTE}</span>
          </div>
        </SectionCard>
      )}

      {filteredPermissions.length > 0 && (
        <SectionCard
          title={`Katalog Hak Akses Jabatan Guru (${filteredPermissions.length} Permission)`}
          description="Admin & Super Admin otomatis memegang seluruh izin. Guru memperoleh izin tambahan dari jabatan aktifnya."
        >
          <div className="overflow-x-auto rounded-lg border border-border/80">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-muted/60 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5">Kode & Nama</th>
                  <th className="px-3 py-2.5">Jabatan Default</th>
                  <th className="px-3 py-2.5">Rute Terbuka</th>
                  <th className="px-3 py-2.5">Keterangan & Batasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredPermissions.map((p) => (
                  <tr key={p.code} className="align-top">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-mono text-[11px] font-semibold text-primary">{p.code}</div>
                      <div className="text-[11px] text-foreground">{p.label}</div>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap">{p.defaultHolders}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground">{p.routes}</td>
                    <td className="px-3 py-2.5 text-muted-foreground leading-relaxed">{p.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}
    </div>
  );

  const renderFeatureMap = () => (
    <div className="space-y-4">
      {filteredPublicRoutes.length > 0 && (
        <SectionCard
          title="Halaman Website Publik"
          description="Dapat diakses pengunjung tanpa login; mendukung PWA dan SEO/OG card."
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPublicRoutes.map((item) => (
              <div
                key={item.href}
                className="flex flex-col justify-between gap-2 rounded-lg border border-border/80 bg-card p-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">{item.title}</span>
                    <span className="font-mono text-[10px] text-muted-foreground">{item.href}</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">{item.description}</p>
                </div>
                <div>
                  <Button asChild variant="outline" size="sm" className="h-7 text-[11px]">
                    <Link href={item.href} target="_blank" rel="noopener noreferrer">
                      Buka Halaman <ArrowUpRight className="ml-1 size-3" />
                    </Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {filteredDashboardModules.map((group) => (
        <SectionCard key={group.id} title={`Modul Dashboard · ${group.title}`}>
          <div className="grid gap-3 sm:grid-cols-2">
            {group.items.map((item) => {
              const lockedForAdmin = Boolean(item.superAdminOnly && !isSuperAdmin);
              return (
                <div
                  key={item.href}
                  className="flex flex-col justify-between gap-2.5 rounded-lg border border-border/80 bg-card p-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold text-foreground">{item.title}</span>
                      {item.superAdminOnly && (
                        <Badge variant="outline" className="text-[10px] border-primary/40 text-primary">
                          Khusus Super Admin
                        </Badge>
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-muted-foreground">{item.href}</div>
                    <p className="text-[11px] leading-relaxed text-muted-foreground">{item.description}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/50">
                    <div className="flex flex-wrap gap-1">
                      {item.roles.map((r) => (
                        <Badge key={r} variant="secondary" className="text-[10px] font-normal">
                          {r}
                        </Badge>
                      ))}
                    </div>
                    {lockedForAdmin ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Lock className="size-3" /> Super Admin
                      </span>
                    ) : (
                      <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-[11px] text-primary">
                        <Link href={item.href}>
                          Buka <ArrowUpRight className="ml-0.5 size-3" />
                        </Link>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>
      ))}
    </div>
  );

  const renderDatabaseAndSecurity = () => (
    <div className="space-y-4">
      {filteredDbGroups.length > 0 && (
        <SectionCard
          title="Kelompok Tabel Database & Migrasi"
          description="Skema public PostgreSQL Supabase dengan 53 file migrasi berurutan (001 s.d. 053) yang bersifat idempotent."
        >
          <div className="space-y-3">
            {filteredDbGroups.map((g) => (
              <div key={g.domain} className="rounded-lg border border-border/80 bg-card p-3 space-y-2">
                <div className="text-xs font-semibold text-foreground">{g.domain}</div>
                <div className="flex flex-wrap gap-1.5">
                  {g.tables.map((t) => (
                    <Badge key={t} variant="outline" className="font-mono text-[10px] font-normal">
                      {t}
                    </Badge>
                  ))}
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">{g.notes}</p>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {filteredSecurity.length > 0 && (
        <SectionCard
          title="Lapisan Keamanan Sistem"
          description="Perlindungan berlapis dari middleware, Server Actions, hingga trigger & RLS database."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {filteredSecurity.map((s) => (
              <div key={s.layer} className="rounded-lg border border-border/80 bg-card p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <ShieldCheck className="size-3.5 text-emerald-600 shrink-0" />
                  <span>{s.layer}</span>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">{s.detail}</p>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {filteredBuckets.length > 0 && (
        <SectionCard
          title="Supabase Storage Buckets (7 Bucket)"
          description="Berkas sensitif disimpan pada bucket privat dan hanya diakses melalui Signed URL berjangka waktu."
        >
          <div className="overflow-x-auto rounded-lg border border-border/80">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-muted/60 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5">Nama Bucket</th>
                  <th className="px-3 py-2.5">Visibilitas</th>
                  <th className="px-3 py-2.5">Kegunaan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredBuckets.map((b) => (
                  <tr key={b.name}>
                    <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-foreground whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <HardDrive className="size-3 text-muted-foreground" />
                        {b.name}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-[10px]',
                          b.visibility === 'Publik'
                            ? 'border-sky-400/60 text-sky-700 dark:text-sky-300'
                            : 'border-emerald-400/60 text-emerald-700 dark:text-emerald-300'
                        )}
                      >
                        {b.visibility}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">{b.usage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}
    </div>
  );

  const renderCommandsAndDeploy = () => (
    <div className="space-y-4">
      {filteredCommands.length > 0 && (
        <SectionCard
          title="Perintah Pengembangan & Pengujian"
          description="Skrip resmi di package.json untuk pengujian kualitas dan build."
        >
          <div className="divide-y divide-border/60 rounded-lg border border-border/80">
            {filteredCommands.map((c) => (
              <div key={c.command} className="flex flex-col gap-1 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <code className="rounded bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground w-fit">
                  {c.command}
                </code>
                <span className="text-xs text-muted-foreground sm:text-right">{c.purpose}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {filteredChecklist.length > 0 && (
        <SectionCard
          title="Checklist Pra-Deploy & Go-Live"
          description="Langkah wajib sebelum merilis pembaruan ke lingkungan produksi."
        >
          <ul className="space-y-2">
            {filteredChecklist.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs text-muted-foreground leading-relaxed">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Bar pencarian instan */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-md">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari topik, modul, permission, atau dampak ganti periode..."
            aria-label="Cari dokumentasi"
            className="h-9 pl-8 pr-8 text-xs"
          />
          {isSearching && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {isSearching ? (
            <span>
              Ditemukan <strong className="text-foreground">{totalMatches}</strong> kecocokan untuk &ldquo;{trimmed}&rdquo;
            </span>
          ) : (
            <Badge variant="outline" className="text-[11px] font-normal">
              Akses: {isSuperAdmin ? 'Super Admin' : 'Admin Akademik'}
            </Badge>
          )}
        </div>
      </div>

      {/* Mode Pencarian Lintas Semua Bagian vs Navigasi Tab */}
      {isSearching ? (
        totalMatches === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-8 text-center">
            <p className="text-sm font-semibold text-foreground">Topik tidak ditemukan</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Coba kata kunci lain seperti &ldquo;reset&rdquo;, &ldquo;semester&rdquo;, &ldquo;presensi&rdquo;, &ldquo;tabungan&rdquo;, atau &ldquo;RLS&rdquo;.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {counts.periode > 0 && renderPeriodAndSop()}
            {counts.akses > 0 && renderRolesAndPermissions()}
            {counts.fitur > 0 && renderFeatureMap()}
            {counts.ringkasan > 0 && renderOverview()}
            {counts.teknis > 0 && renderDatabaseAndSecurity()}
            {counts.deploy > 0 && renderCommandsAndDeploy()}
          </div>
        )
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 bg-muted/60 p-1">
            <TabsTrigger value="ringkasan" className="text-xs gap-1.5">
              <BookOpen className="size-3.5" /> Ringkasan
            </TabsTrigger>
            <TabsTrigger value="periode" className="text-xs gap-1.5">
              <CalendarSync className="size-3.5" /> Ganti Periode &amp; SOP
            </TabsTrigger>
            <TabsTrigger value="akses" className="text-xs gap-1.5">
              <Users className="size-3.5" /> Peran &amp; Hak Akses
            </TabsTrigger>
            <TabsTrigger value="fitur" className="text-xs gap-1.5">
              <LayoutGrid className="size-3.5" /> Peta Fitur
            </TabsTrigger>
            <TabsTrigger value="teknis" className="text-xs gap-1.5">
              <Database className="size-3.5" /> Database &amp; Keamanan
            </TabsTrigger>
            <TabsTrigger value="deploy" className="text-xs gap-1.5">
              <Terminal className="size-3.5" /> Perintah &amp; Deploy
            </TabsTrigger>
          </TabsList>

          <TabsContent value="ringkasan">{renderOverview()}</TabsContent>
          <TabsContent value="periode">{renderPeriodAndSop()}</TabsContent>
          <TabsContent value="akses">{renderRolesAndPermissions()}</TabsContent>
          <TabsContent value="fitur">{renderFeatureMap()}</TabsContent>
          <TabsContent value="teknis">{renderDatabaseAndSecurity()}</TabsContent>
          <TabsContent value="deploy">{renderCommandsAndDeploy()}</TabsContent>
        </Tabs>
      )}
    </div>
  );
}
