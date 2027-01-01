'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { zipSync } from 'fflate';
import { toast } from 'sonner';
import {
  Box,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  Image as ImageIcon,
  Loader2,
  Palette,
  QrCode,
  RefreshCw,
  RotateCw,
  Ruler,
  Save,
  Search,
  Settings2,
  Sparkles,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';

import {
  ID_CARD_COLOR_PRESETS,
  ID_CARD_SIZE_OPTIONS,
  ID_CARD_TEMPLATES,
  LANYARD_SIZE_OPTIONS,
  getIdCardSizeOption,
  getLanyardSizeOption,
  type IdCardConfig,
  type IdCardFinish,
  type IdCardMetal,
  type IdCardOrientation,
  type IdCardTemplateId,
} from '@/lib/id-card-config';
import {
  canvasToPngBlob,
  canvasToPngBytes,
  downloadBlob,
  renderLanyardStrapPreview,
  renderLanyardStrapPrint,
  renderLanyardStrapTile,
  renderStudentIdCardBack,
  renderStudentIdCardFront,
  renderStudentQrCanvas,
  sanitizeFilename,
  type IdCardSchoolData,
  type IdCardStudentData,
} from '@/lib/id-card-renderer';
import { regenerateStudentQrTokenAction, saveIdCardConfigAction } from '@/actions/id-card.actions';

const Lanyard = dynamic(() => import('@/components/id-card/lanyard'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3">
      <Skeleton className="h-72 w-48 rounded-2xl" />
      <p className="text-xs text-muted-foreground">Memuat pratinjau 3D Lanyard…</p>
    </div>
  ),
});

export interface StudioStudent extends IdCardStudentData {
  classroomId: string | null;
}

interface IdCardStudioClientProps {
  school: IdCardSchoolData;
  initialConfig: IdCardConfig;
  activeAcademicYear: string;
  classrooms: Array<{ id: string; name: string }>;
  initialStudents: StudioStudent[];
}

type PreviewView = '3d' | 'front' | 'back' | 'strap';

export function IdCardStudioClient({
  school,
  initialConfig,
  activeAcademicYear,
  classrooms,
  initialStudents,
}: IdCardStudioClientProps) {
  const [students, setStudents] = React.useState<StudioStudent[]>(initialStudents);
  const [config, setConfig] = React.useState<IdCardConfig>(initialConfig);
  const [rulesText, setRulesText] = React.useState(initialConfig.backRules.join('\n'));
  const [previewStudentId, setPreviewStudentId] = React.useState<string>(initialStudents[0]?.id ?? '');
  const [previewView, setPreviewView] = React.useState<PreviewView>('3d');

  const [frontPreviewUrl, setFrontPreviewUrl] = React.useState<string | undefined>(undefined);
  const [backPreviewUrl, setBackPreviewUrl] = React.useState<string | undefined>(undefined);
  const [strapTileUrl, setStrapTileUrl] = React.useState<string | undefined>(undefined);
  const [strapFrontPreviewUrl, setStrapFrontPreviewUrl] = React.useState<string | undefined>(undefined);
  const [strapBackPreviewUrl, setStrapBackPreviewUrl] = React.useState<string | undefined>(undefined);
  const [isRenderingPreview, setIsRenderingPreview] = React.useState(false);

  const [search, setSearch] = React.useState('');
  const [classroomFilter, setClassroomFilter] = React.useState('all');
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [includeQrLabel, setIncludeQrLabel] = React.useState(true);

  const [isSaving, startSaving] = React.useTransition();
  const [isRegenerating, startRegenerating] = React.useTransition();
  const [exportState, setExportState] = React.useState<{
    active: boolean;
    label: string;
    current: number;
    total: number;
  }>({ active: false, label: '', current: 0, total: 0 });

  const previewStudent = React.useMemo<StudioStudent>(() => {
    const found = students.find((s) => s.id === previewStudentId);
    if (found) return found;
    if (students[0]) return students[0];
    return {
      id: 'sample',
      name: 'Muhammad Fajar Pratama',
      nis: '20260001',
      nisn: '0123456789',
      classroomId: null,
      classroomName: 'Kelas 1A',
      gender: 'L',
      avatarUrl: null,
      qrToken: '00000000000000000000000000000001',
    };
  }, [students, previewStudentId]);

  const effectiveConfig = React.useMemo<IdCardConfig>(() => {
    const parsedRules = rulesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 8);
    return {
      ...config,
      backRules: parsedRules.length > 0 ? parsedRules : initialConfig.backRules,
    };
  }, [config, rulesText, initialConfig.backRules]);

  const cardSpec = React.useMemo(
    () => getIdCardSizeOption(effectiveConfig.cardSize, effectiveConfig.orientation),
    [effectiveConfig.cardSize, effectiveConfig.orientation]
  );

  const sizeSpec = React.useMemo(
    () => getLanyardSizeOption(effectiveConfig.lanyardSize),
    [effectiveConfig.lanyardSize]
  );

  // Render ulang sisi depan, belakang & tekstur tali secara debounced untuk preview 3D Lanyard & 2D
  React.useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsRenderingPreview(true);
      try {
        const [frontCanvas, backCanvas, strapTileCanvas, strapFrontCanvas, strapBackCanvas] =
          await Promise.all([
            renderStudentIdCardFront(previewStudent, school, effectiveConfig, activeAcademicYear),
            renderStudentIdCardBack(school, effectiveConfig),
            renderLanyardStrapTile(school, effectiveConfig),
            renderLanyardStrapPreview(school, effectiveConfig, 'front'),
            renderLanyardStrapPreview(school, effectiveConfig, 'back'),
          ]);
        if (cancelled) return;
        setFrontPreviewUrl(frontCanvas.toDataURL('image/png'));
        setBackPreviewUrl(backCanvas.toDataURL('image/png'));
        setStrapTileUrl(strapTileCanvas.toDataURL('image/png'));
        setStrapFrontPreviewUrl(strapFrontCanvas.toDataURL('image/png'));
        setStrapBackPreviewUrl(strapBackCanvas.toDataURL('image/png'));
      } catch (err) {
        if (!cancelled) {
          toast.error(err instanceof Error ? err.message : 'Gagal merender pratinjau kartu.');
        }
      } finally {
        if (!cancelled) setIsRenderingPreview(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [previewStudent, school, effectiveConfig, activeAcademicYear]);

  const filteredStudents = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (classroomFilter !== 'all' && s.classroomId !== classroomFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        (s.nisn ?? '').toLowerCase().includes(q) ||
        (s.classroomName ?? '').toLowerCase().includes(q)
      );
    });
  }, [students, search, classroomFilter]);

  const selectedStudents = React.useMemo(
    () => students.filter((s) => selectedIds.has(s.id)),
    [students, selectedIds]
  );

  const allFilteredSelected =
    filteredStudents.length > 0 && filteredStudents.every((s) => selectedIds.has(s.id));

  const toggleSelectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredStudents.forEach((s) => next.delete(s.id));
      } else {
        filteredStudents.forEach((s) => next.add(s.id));
      }
      return next;
    });
  };

  const toggleStudent = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyTemplate = (templateId: IdCardTemplateId) => {
    const preset = ID_CARD_TEMPLATES.find((t) => t.id === templateId);
    if (!preset) return;
    setConfig((prev) => ({
      ...prev,
      template: templateId,
      primaryColor: preset.defaultPrimary,
      accentColor: preset.defaultAccent,
      cardColor: preset.defaultCard,
      textColor: preset.defaultText,
      strapColor: preset.defaultStrap,
    }));
  };

  const handleSaveConfig = () => {
    startSaving(async () => {
      const res = await saveIdCardConfigAction(effectiveConfig);
      if (res.success) {
        setConfig(res.data);
        setRulesText(res.data.backRules.join('\n'));
        toast.success(res.message);
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleRegenerateQr = (student: StudioStudent) => {
    startRegenerating(async () => {
      const res = await regenerateStudentQrTokenAction(student.id);
      if (res.success) {
        setStudents((prev) =>
          prev.map((s) => (s.id === student.id ? { ...s, qrToken: res.data.qr_token } : s))
        );
        toast.success(res.message);
      } else {
        toast.error(res.error);
      }
    });
  };

  const downloadSingleFront = async (student: StudioStudent) => {
    try {
      const canvas = await renderStudentIdCardFront(student, school, effectiveConfig, activeAcademicYear);
      const blob = await canvasToPngBlob(canvas, 300);
      downloadBlob(
        blob,
        `idcard-depan_${cardSpec.id}_${sanitizeFilename(student.nis)}_${sanitizeFilename(student.name)}.png`
      );
      toast.success(
        `ID Card depan ${student.name} (${cardSpec.id} • ${cardSpec.paperLabel} • 300 DPI) berhasil diunduh.`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunduh ID Card depan.');
    }
  };

  const downloadSingleQr = async (student: StudioStudent) => {
    try {
      const canvas = await renderStudentQrCanvas(student, school, { size: 720, includeLabel: includeQrLabel });
      const blob = await canvasToPngBlob(canvas, 300);
      downloadBlob(blob, `qr_${sanitizeFilename(student.nis)}_${sanitizeFilename(student.name)}.png`);
      toast.success(`QR Code ${student.name} berhasil diunduh.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunduh QR Code.');
    }
  };

  const downloadBackCard = async () => {
    try {
      const canvas = await renderStudentIdCardBack(school, effectiveConfig);
      const blob = await canvasToPngBlob(canvas, 300);
      downloadBlob(blob, `idcard-belakang_${cardSpec.id}_${sanitizeFilename(school.schoolName)}.png`);
      toast.success(
        `Desain belakang ID Card (${cardSpec.id} • ${cardSpec.paperLabel} • 300 DPI) berhasil diunduh.`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunduh desain belakang.');
    }
  };

  const downloadStrapPrint = async (side: 'front' | 'back') => {
    try {
      const canvas = await renderLanyardStrapPrint(school, effectiveConfig, side);
      const blob = await canvasToPngBlob(canvas, 200);
      const sideLabel = side === 'front' ? 'depan' : 'belakang';
      downloadBlob(
        blob,
        `lanyard-${sideLabel}_${sizeSpec.id}_${sanitizeFilename(school.schoolName)}.png`
      );
      toast.success(
        `Desain tali lanyard ${sideLabel} (${sizeSpec.label} • ${sizeSpec.exportWidthPx}×${sizeSpec.exportHeightPx} px • 200 DPI) berhasil diunduh.`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Gagal mengunduh desain tali lanyard ${side === 'front' ? 'depan' : 'belakang'}.`);
    }
  };

  const exportZip = async (
    targetStudents: StudioStudent[],
    kind: 'qr' | 'front',
    zipLabel: string
  ) => {
    if (targetStudents.length === 0) {
      toast.error('Tidak ada siswa untuk diunduh.');
      return;
    }
    if (targetStudents.length === 1) {
      if (kind === 'qr') await downloadSingleQr(targetStudents[0]);
      else await downloadSingleFront(targetStudents[0]);
      return;
    }

    setExportState({ active: true, label: zipLabel, current: 0, total: targetStudents.length });
    try {
      const files: Record<string, Uint8Array> = {};
      for (let i = 0; i < targetStudents.length; i++) {
        const s = targetStudents[i];
        const canvas =
          kind === 'qr'
            ? await renderStudentQrCanvas(s, school, { size: 720, includeLabel: includeQrLabel })
            : await renderStudentIdCardFront(s, school, effectiveConfig, activeAcademicYear);
        const bytes = await canvasToPngBytes(canvas, 300);
        const prefix = s.classroomName ? `${sanitizeFilename(s.classroomName)}/` : '';
        const filename =
          kind === 'qr'
            ? `${prefix}qr_${sanitizeFilename(s.nis)}_${sanitizeFilename(s.name)}.png`
            : `${prefix}idcard-depan_${cardSpec.id}_${sanitizeFilename(s.nis)}_${sanitizeFilename(s.name)}.png`;
        files[filename] = bytes;
        setExportState({ active: true, label: zipLabel, current: i + 1, total: targetStudents.length });
      }
      const zipped = zipSync(files, { level: 0 });
      const blob = new Blob([new Uint8Array(zipped)], { type: 'application/zip' });
      const stamp = new Date().toISOString().slice(0, 10);
      downloadBlob(
        blob,
        kind === 'qr'
          ? `qr-code-siswa-${stamp}.zip`
          : `idcard-depan-${cardSpec.id}-${stamp}.zip`
      );
      toast.success(`Berhasil mengunduh ${targetStudents.length} file ${kind === 'qr' ? 'QR Code' : 'ID Card depan'} dalam ZIP.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal membuat file ZIP.');
    } finally {
      setExportState({ active: false, label: '', current: 0, total: 0 });
    }
  };

  return (
    <div className="space-y-6">
      {!school.logoUrl && (
        <div className="flex flex-col gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
            <Settings2 className="size-4 shrink-0" />
            <span>
              Logo sekolah belum diunggah di halaman Identitas Sekolah. Saat ini kartu menggunakan monogram sementara.
            </span>
          </div>
          <Button asChild size="sm" variant="outline" className="h-8 text-xs shrink-0">
            <Link href="/dashboard/settings">
              Unggah Logo di Settings
              <ExternalLink className="ml-1.5 size-3.5" />
            </Link>
          </Button>
        </div>
      )}

      {/* Studio 2 Kolom: Preview 3D Lanyard + Panel Pengaturan */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Stage Preview 3D */}
        <Card className="xl:col-span-6 overflow-hidden">
          <CardHeader className="pb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="size-4 text-primary" />
                Pratinjau ID Card Interaktif
              </CardTitle>
              <CardDescription className="text-xs">
                Menampilkan: <span className="font-medium text-foreground">{previewStudent.name}</span> ({previewStudent.classroomName || 'Belum Ada Kelas'})
              </CardDescription>
            </div>
            <div className="grid grid-cols-4 gap-1 rounded-lg border bg-muted/40 p-1 sm:flex sm:items-center">
              <Button
                type="button"
                size="sm"
                variant={previewView === '3d' ? 'default' : 'ghost'}
                className="h-7 px-1.5 text-[11px] sm:px-2.5 sm:text-xs"
                onClick={() => setPreviewView('3d')}
              >
                <Box className="mr-1 size-3 shrink-0 sm:size-3.5" />
                <span className="truncate">3D</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant={previewView === 'front' ? 'default' : 'ghost'}
                className="h-7 px-1.5 text-[11px] sm:px-2.5 sm:text-xs"
                onClick={() => setPreviewView('front')}
              >
                Depan
              </Button>
              <Button
                type="button"
                size="sm"
                variant={previewView === 'back' ? 'default' : 'ghost'}
                className="h-7 px-1.5 text-[11px] sm:px-2.5 sm:text-xs"
                onClick={() => setPreviewView('back')}
              >
                Belakang
              </Button>
              <Button
                type="button"
                size="sm"
                variant={previewView === 'strap' ? 'default' : 'ghost'}
                className="h-7 px-1.5 text-[11px] sm:px-2.5 sm:text-xs"
                onClick={() => setPreviewView('strap')}
              >
                <Ruler className="mr-1 size-3 shrink-0 sm:size-3.5" />
                Tali
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="relative h-[380px] w-full overflow-hidden rounded-xl border bg-[radial-gradient(circle_at_50%_20%,rgba(59,130,246,0.14),transparent_60%),linear-gradient(180deg,hsl(var(--muted)/0.35),hsl(var(--background)))] sm:h-[480px] xl:h-[520px]">
              {isRenderingPreview && (
                <div className="absolute right-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-full border bg-background/85 px-2.5 py-1 text-[11px] font-medium backdrop-blur">
                  <Loader2 className="size-3 animate-spin" />
                  Memperbarui…
                </div>
              )}

              {previewView === '3d' ? (
                <>
                  <Lanyard
                    frontImage={frontPreviewUrl}
                    backImage={backPreviewUrl}
                    strapImage={strapTileUrl}
                    orientation={effectiveConfig.orientation}
                    cardDimensions={cardSpec.dimensions3D}
                    finish={effectiveConfig.finish}
                    metal={effectiveConfig.metal}
                    cornerRadius={effectiveConfig.cornerRadius}
                    cardColor={effectiveConfig.cardColor}
                    strapColor={effectiveConfig.strapColor}
                    strapWidth={sizeSpec.strapWidth3D}
                    strapLength={sizeSpec.strapLength3D}
                    size={cardSpec.stageSize3D}
                    breeze={0.35}
                    interactive
                    intro
                  />
                  <div className="pointer-events-none absolute left-3 top-3 z-10 inline-flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-full border bg-background/85 px-2.5 py-1 text-[11px] font-medium backdrop-blur">
                    <Ruler className="size-3 shrink-0 text-primary" />
                    <span className="truncate">
                      Kartu {cardSpec.id} ({cardSpec.paperLabel}) • Tali {sizeSpec.shortLabel}
                    </span>
                  </div>
                  <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-full border bg-background/80 px-3 py-1 text-center text-[10px] leading-snug text-muted-foreground shadow-sm backdrop-blur sm:text-[11px]">
                    Seret untuk mengayun • Klik kartu untuk membalik Depan / Belakang
                  </div>
                </>
              ) : previewView === 'strap' ? (
                <div className="flex h-full w-full flex-col justify-center gap-5 p-5 overflow-y-auto">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        Bentangan Desain Tali Lanyard ({sizeSpec.label})
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Panjang {sizeSpec.lengthRange} • Tinggi jadi {sizeSpec.foldedHeight} • Ekspor PNG 200 DPI:{' '}
                        <span className="font-mono font-semibold text-foreground">
                          {sizeSpec.exportWidthPx}×{sizeSpec.exportHeightPx} px
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold">Sisi Depan (Tampak Luar)</Label>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px]"
                        onClick={() => downloadStrapPrint('front')}
                      >
                        <Download className="mr-1 size-3" />
                        Unduh Tali Depan
                      </Button>
                    </div>
                    <div className="overflow-hidden rounded-lg border bg-muted/40 p-3">
                      {strapFrontPreviewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={strapFrontPreviewUrl}
                          alt="Pratinjau Desain Tali Lanyard Depan"
                          className="w-full rounded shadow-md"
                        />
                      ) : (
                        <Skeleton className="h-10 w-full rounded" />
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold">Sisi Belakang (Tampak Dalam)</Label>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px]"
                        onClick={() => downloadStrapPrint('back')}
                      >
                        <Download className="mr-1 size-3" />
                        Unduh Tali Belakang
                      </Button>
                    </div>
                    <div className="overflow-hidden rounded-lg border bg-muted/40 p-3">
                      {strapBackPreviewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={strapBackPreviewUrl}
                          alt="Pratinjau Desain Tali Lanyard Belakang"
                          className="w-full rounded shadow-md"
                        />
                      ) : (
                        <Skeleton className="h-10 w-full rounded" />
                      )}
                    </div>
                  </div>

                  <p className="text-[11px] text-muted-foreground rounded-lg border bg-muted/30 p-3">
                    {sizeSpec.description} Garis putus-putus menandai titik lipat tengah leher dan batas jahit pengait.
                  </p>
                </div>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6">
                  <div className="inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full border bg-background/85 px-3 py-1 text-[11px] font-medium backdrop-blur">
                    <Badge variant="default" className="text-[10px] px-1.5 py-0">{cardSpec.id}</Badge>
                    <span>Isi {cardSpec.paperLabel}</span>
                    <span className="text-muted-foreground">•</span>
                    <span className="text-muted-foreground">Plastik {cardSpec.outerPlasticLabel}</span>
                    <span className="text-muted-foreground">•</span>
                    <span className="font-mono">{cardSpec.exportWidthPx}×{cardSpec.exportHeightPx} px (300 DPI)</span>
                  </div>
                  {(previewView === 'front' ? frontPreviewUrl : backPreviewUrl) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewView === 'front' ? frontPreviewUrl : backPreviewUrl}
                      alt={previewView === 'front' ? 'Pratinjau ID Card Depan' : 'Pratinjau ID Card Belakang'}
                      className="max-h-[calc(100%-2.5rem)] max-w-full rounded-xl shadow-2xl ring-1 ring-border"
                    />
                  ) : (
                    <Skeleton className="h-80 w-56 rounded-xl" />
                  )}
                </div>
              )}
            </div>

            {/* Aksi Cepat Kartu Sedang Dipratinjau */}
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <Button
                type="button"
                size="sm"
                className="h-9 text-xs sm:h-8"
                onClick={() => downloadSingleFront(previewStudent)}
                disabled={students.length === 0}
              >
                <Download className="mr-1.5 size-3.5 shrink-0" />
                <span className="truncate">Unduh Depan</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-9 text-xs sm:h-8"
                onClick={() => downloadSingleQr(previewStudent)}
                disabled={students.length === 0}
              >
                <QrCode className="mr-1.5 size-3.5 shrink-0" />
                <span className="truncate">Unduh QR</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="h-9 text-xs sm:h-8"
                onClick={downloadBackCard}
              >
                <ImageIcon className="mr-1.5 size-3.5 shrink-0" />
                <span className="truncate">Belakang (1 File)</span>
              </Button>
              {students.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-9 text-xs text-muted-foreground hover:text-destructive sm:ml-auto sm:h-8"
                  disabled={isRegenerating}
                  onClick={() => handleRegenerateQr(previewStudent)}
                  title="Buat ulang token QR jika kartu lama hilang"
                >
                  <RefreshCw className={`mr-1.5 size-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
                  Reset QR
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Panel Pengaturan Desain */}
        <Card className="xl:col-span-6">
          <CardHeader className="pb-3 flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Palette className="size-4 text-primary" />
                Pengaturan Desain Kartu
              </CardTitle>
              <CardDescription className="text-xs">
                Semua perubahan langsung tampil di Lanyard 3D dan tersimpan untuk unduhan massal.
              </CardDescription>
            </div>
            <Button size="sm" onClick={handleSaveConfig} disabled={isSaving} className="shrink-0">
              {isSaving ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <Save className="mr-1.5 size-3.5" />}
              Simpan Desain
            </Button>
          </CardHeader>

          <CardContent>
            <Tabs defaultValue="desain" className="w-full">
              <TabsList className="grid w-full grid-cols-3 mb-4">
                <TabsTrigger value="desain" className="px-1.5 text-[11px] sm:text-xs">Desain Kartu</TabsTrigger>
                <TabsTrigger value="lanyard" className="px-1.5 text-[11px] sm:text-xs">Ukuran Lanyard</TabsTrigger>
                <TabsTrigger value="belakang" className="px-1.5 text-[11px] sm:text-xs">Sisi Belakang</TabsTrigger>
              </TabsList>

              <TabsContent value="desain" className="space-y-4">
                {/* Layout & Mode QR */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Orientasi Layout</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['portrait', 'landscape'] as IdCardOrientation[]).map((orient) => (
                        <Button
                          key={orient}
                          type="button"
                          size="sm"
                          variant={config.orientation === orient ? 'default' : 'outline'}
                          className="h-9 text-xs"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              orientation: orient,
                              cardSize:
                                orient === 'landscape'
                                  ? prev.orientation === 'landscape'
                                    ? prev.cardSize
                                    : 'A1'
                                  : prev.orientation === 'portrait'
                                    ? prev.cardSize
                                    : 'B1',
                            }))
                          }
                        >
                          <RotateCw className={`mr-1.5 size-3.5 ${orient === 'landscape' ? 'rotate-90' : ''}`} />
                          {orient === 'portrait' ? 'Portrait' : 'Landscape'}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Konten Tambahan Kartu</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={config.showQrCode ? 'default' : 'outline'}
                        className="h-9 text-xs"
                        onClick={() => setConfig((prev) => ({ ...prev, showQrCode: true }))}
                      >
                        <QrCode className="mr-1.5 size-3.5" />
                        Dengan QR
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={!config.showQrCode ? 'default' : 'outline'}
                        className="h-9 text-xs"
                        onClick={() => setConfig((prev) => ({ ...prev, showQrCode: false }))}
                      >
                        <ImageIcon className="mr-1.5 size-3.5" />
                        Logo Saja
                      </Button>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {config.showQrCode
                        ? 'QR Code pribadi siswa dicetak di sisi depan kartu.'
                        : 'Tanpa QR Code — menampilkan logo sekolah dari /settings.'}
                    </p>
                  </div>
                </div>

                {/* Pilihan Ukuran ID Card (B1-B4 Portrait, A1-A3 Landscape) */}
                <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label className="text-xs font-semibold flex items-center gap-1.5">
                      <Ruler className="size-3.5 text-primary" />
                      Ukuran ID Card (Plastik Mika & Kertas Isi)
                    </Label>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {cardSpec.id} • {cardSpec.paperLabel} • {cardSpec.exportWidthPx}×{cardSpec.exportHeightPx} px
                    </Badge>
                  </div>

                  <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                    {(['portrait', 'landscape'] as const).map((groupOrient) => (
                      <div key={groupOrient} className="space-y-1.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {groupOrient === 'portrait' ? 'Portrait (Berdiri)' : 'Landscape (Mendatar)'}
                        </p>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {ID_CARD_SIZE_OPTIONS.filter((opt) => opt.orientation === groupOrient).map((opt) => {
                            const active = config.cardSize === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  setConfig((prev) => ({
                                    ...prev,
                                    cardSize: opt.id,
                                    orientation: opt.orientation,
                                  }))
                                }
                                className={`flex flex-col gap-1 rounded-lg border p-2 text-left transition-all ${
                                  active
                                    ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                    : 'bg-background hover:border-primary/40 hover:bg-muted/40'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5">
                                    <Badge
                                      variant={active ? 'default' : 'secondary'}
                                      className="font-mono text-[10px] px-1.5 py-0"
                                    >
                                      {opt.id}
                                    </Badge>
                                    <span className="text-[11px] font-bold text-foreground">
                                      {opt.paperLabel}
                                    </span>
                                  </div>
                                  {active && <CheckCircle2 className="size-3.5 text-primary shrink-0" />}
                                </div>
                                <span className="text-[10px] text-muted-foreground">
                                  Mika: {opt.outerPlasticLabel} •{' '}
                                  <span className="font-mono">{opt.exportWidthPx}×{opt.exportHeightPx} px</span>
                                </span>
                                <span className="text-[10px] leading-snug text-muted-foreground">
                                  {opt.description}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Template Cards */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Pilihan Template Desain</Label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {ID_CARD_TEMPLATES.map((tpl) => {
                      const active = config.template === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyTemplate(tpl.id)}
                          className={`group flex flex-col gap-1.5 rounded-lg border p-2.5 text-left transition-all ${
                            active
                              ? 'border-primary bg-primary/5 ring-1 ring-primary'
                              : 'hover:border-primary/50 hover:bg-muted/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold">{tpl.label}</span>
                            {active && <CheckCircle2 className="size-3.5 text-primary shrink-0" />}
                          </div>
                          <div className="flex items-center gap-1">
                            <span
                              className="h-3 w-6 rounded-sm border"
                              style={{ backgroundColor: tpl.defaultPrimary }}
                            />
                            <span
                              className="h-3 w-6 rounded-sm border"
                              style={{ backgroundColor: tpl.defaultAccent }}
                            />
                            <span
                              className="h-3 w-4 rounded-sm border"
                              style={{ backgroundColor: tpl.defaultCard }}
                            />
                          </div>
                          <span className="text-[10px] leading-snug text-muted-foreground">
                            {tpl.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Palet Warna Cepat */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Palet Warna Cepat</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {ID_CARD_COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            primaryColor: preset.primary,
                            accentColor: preset.accent,
                            strapColor: preset.strap,
                            cardColor: preset.card,
                            textColor: preset.text,
                          }))
                        }
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium hover:bg-muted"
                      >
                        <span
                          className="size-2.5 rounded-full"
                          style={{ backgroundColor: preset.primary }}
                        />
                        <span
                          className="size-2.5 rounded-full -ml-1 ring-1 ring-background"
                          style={{ backgroundColor: preset.accent }}
                        />
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pemilih Warna Kustom */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {(
                    [
                      ['primaryColor', 'Warna Utama'],
                      ['accentColor', 'Warna Aksen'],
                      ['cardColor', 'Latar Kartu'],
                      ['textColor', 'Warna Teks'],
                      ['strapColor', 'Tali Lanyard'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key} className="space-y-1">
                      <Label htmlFor={`color-${key}`} className="text-[11px] text-muted-foreground">
                        {label}
                      </Label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id={`color-${key}`}
                          type="color"
                          value={config[key]}
                          onChange={(e) => setConfig((prev) => ({ ...prev, [key]: e.target.value }))}
                          className="h-8 w-9 cursor-pointer rounded border bg-transparent p-0.5"
                        />
                        <Input
                          value={config[key]}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (/^#[0-9a-fA-F]{0,6}$/.test(val)) {
                              setConfig((prev) => ({ ...prev, [key]: val }));
                            }
                          }}
                          className="h-8 text-[11px] font-mono"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Judul Kartu & Tahun Ajaran */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="cardTitle" className="text-xs">Judul Kartu Depan</Label>
                    <Input
                      id="cardTitle"
                      value={config.cardTitle}
                      maxLength={40}
                      onChange={(e) => setConfig((prev) => ({ ...prev, cardTitle: e.target.value }))}
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="academicYearLabel" className="text-xs">
                      Label Tahun Ajaran <span className="text-muted-foreground">(opsional)</span>
                    </Label>
                    <Input
                      id="academicYearLabel"
                      value={config.academicYearLabel}
                      placeholder={activeAcademicYear || '2026/2027'}
                      maxLength={30}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, academicYearLabel: e.target.value }))
                      }
                      className="h-9 text-xs"
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="lanyard" className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs font-semibold">Pilih Ukuran Tali Lanyard</Label>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      Aktif: {sizeSpec.label}
                    </Badge>
                  </div>
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                    {LANYARD_SIZE_OPTIONS.map((opt) => {
                      const active = config.lanyardSize === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setConfig((prev) => ({ ...prev, lanyardSize: opt.id }))}
                          className={`w-full rounded-lg border p-2.5 text-left transition-all ${
                            active
                              ? 'border-primary bg-primary/5 ring-1 ring-primary'
                              : 'hover:border-primary/40 hover:bg-muted/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="inline-block rounded-full border shrink-0"
                                style={{
                                  width: '28px',
                                  height: `${Math.round(opt.widthMm * 0.55)}px`,
                                  backgroundColor: config.strapColor,
                                }}
                              />
                              <span className="text-xs font-bold text-foreground">{opt.label}</span>
                            </div>
                            {active && <CheckCircle2 className="size-4 text-primary shrink-0" />}
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px]">
                            <Badge variant="secondary" className="font-normal">
                              Bentangan: {opt.lengthRange}
                            </Badge>
                            <Badge variant="secondary" className="font-normal">
                              Jadi: {opt.foldedHeight}
                            </Badge>
                            <Badge variant="outline" className="font-mono font-normal">
                              {opt.exportWidthPx}×{opt.exportHeightPx} px
                            </Badge>
                          </div>
                          <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                            {opt.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="lanyardText" className="text-xs">
                      Teks Tali Depan <span className="text-muted-foreground">(opsional)</span>
                    </Label>
                    <Input
                      id="lanyardText"
                      value={config.lanyardText}
                      placeholder={school.schoolName.toUpperCase()}
                      maxLength={60}
                      onChange={(e) => setConfig((prev) => ({ ...prev, lanyardText: e.target.value }))}
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="lanyardBackText" className="text-xs">
                      Teks Tali Belakang <span className="text-muted-foreground">(opsional)</span>
                    </Label>
                    <Input
                      id="lanyardBackText"
                      value={config.lanyardBackText}
                      placeholder={school.npsn ? `${school.schoolName} • NPSN ${school.npsn}` : school.schoolName}
                      maxLength={80}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, lanyardBackText: e.target.value }))
                      }
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="rounded-lg border bg-muted/30 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold">Ekspor Desain Tali ({sizeSpec.label})</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => setPreviewView('strap')}
                    >
                      <Eye className="mr-1 size-3.5" />
                      Lihat Bentangan
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 text-xs sm:h-8"
                      onClick={() => downloadStrapPrint('front')}
                    >
                      <Download className="mr-1.5 size-3.5 shrink-0" />
                      <span className="truncate">Tali Depan</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 text-xs sm:h-8"
                      onClick={() => downloadStrapPrint('back')}
                    >
                      <Download className="mr-1.5 size-3.5 shrink-0" />
                      <span className="truncate">Tali Belakang</span>
                    </Button>
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    Ukuran ekspor otomatis mengikuti pilihan tali: <span className="font-mono font-semibold">{sizeSpec.exportLengthCm} × {sizeSpec.widthCm} cm</span> ({sizeSpec.exportWidthPx}×{sizeSpec.exportHeightPx} px, 200 DPI).
                  </p>
                </div>
              </TabsContent>

              <TabsContent value="belakang" className="space-y-4">
                {/* Material & Klip Lanyard (2 kolom sejajar di HP maupun desktop) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1.5 min-w-0">
                    <Label className="block truncate text-xs">Efek Permukaan Kartu (3D)</Label>
                    <Select
                      value={config.finish}
                      onValueChange={(v) => setConfig((prev) => ({ ...prev, finish: v as IdCardFinish }))}
                    >
                      <SelectTrigger className="h-9 w-full text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="glossy">Glossy (Mengilap)</SelectItem>
                        <SelectItem value="matte">Matte (Doff)</SelectItem>
                        <SelectItem value="holographic">Holographic (Foil Pelangi)</SelectItem>
                        <SelectItem value="metallic">Metallic (Metalik)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <Label className="block truncate text-xs">Warna Klip & Ring Metal</Label>
                    <Select
                      value={config.metal}
                      onValueChange={(v) => setConfig((prev) => ({ ...prev, metal: v as IdCardMetal }))}
                    >
                      <SelectTrigger className="h-9 w-full text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="silver">Silver (Perak)</SelectItem>
                        <SelectItem value="gold">Gold (Emas)</SelectItem>
                        <SelectItem value="graphite">Graphite (Gelap)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <Label htmlFor="cornerRadius">Kelengkungan Sudut Kartu</Label>
                    <span className="font-mono text-muted-foreground">{Math.round(config.cornerRadius * 100)}%</span>
                  </div>
                  <input
                    id="cornerRadius"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={config.cornerRadius}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, cornerRadius: Number(e.target.value) }))
                    }
                    className="w-full accent-primary"
                  />
                </div>

                {/* Sisi Belakang (Seragam untuk semua siswa) */}
                <div className="rounded-lg border bg-muted/25 p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold">Desain Belakang (Seragam Semua Siswa)</p>
                    <Badge variant="secondary" className="text-[10px]">1 File PNG</Badge>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="backTitle" className="text-xs">Judul Sisi Belakang</Label>
                    <Input
                      id="backTitle"
                      value={config.backTitle}
                      maxLength={60}
                      onChange={(e) => setConfig((prev) => ({ ...prev, backTitle: e.target.value }))}
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="backRules" className="text-xs">
                      Poin Tata Tertib / Keterangan <span className="text-muted-foreground">(1 baris = 1 poin, maks 8)</span>
                    </Label>
                    <Textarea
                      id="backRules"
                      rows={5}
                      value={rulesText}
                      onChange={(e) => setRulesText(e.target.value)}
                      className="text-xs leading-relaxed"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="backFooterNote" className="text-xs">Catatan Kaki Belakang</Label>
                    <Textarea
                      id="backFooterNote"
                      rows={2}
                      maxLength={220}
                      value={config.backFooterNote}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, backFooterNote: e.target.value }))
                      }
                      className="text-xs"
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Logo, alamat, nomor telepon, WhatsApp, dan email pada sisi belakang diambil otomatis dari halaman{' '}
                    <Link href="/dashboard/settings" className="underline text-foreground">
                      Identitas Sekolah
                    </Link>
                    .
                  </p>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      {/* Daftar Siswa & Unduhan Massal */}
      <Card>
        <CardHeader className="pb-3 space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle className="text-base">Daftar Siswa & Pengunduhan Massal</CardTitle>
              <CardDescription className="text-xs">
                Total {students.length} siswa aktif • {selectedIds.size} dipilih. Setiap siswa otomatis memiliki QR Code Absensi pribadi.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] cursor-pointer hover:bg-muted/50">
                <Checkbox
                  checked={includeQrLabel}
                  onCheckedChange={(checked) => setIncludeQrLabel(checked === true)}
                />
                Sertakan nama & NIS di bawah QR
              </label>
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                onClick={downloadBackCard}
              >
                <ImageIcon className="mr-1.5 size-3.5" />
                Unduh Belakang (1 PNG)
              </Button>
            </div>
          </div>

          {/* Tombol Ekspor Massal */}
          <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/30 p-3 sm:flex sm:flex-wrap sm:items-center">
            <Button
              size="sm"
              className="h-9 text-[11px] sm:h-8 sm:text-xs"
              disabled={exportState.active || selectedStudents.length === 0}
              onClick={() => exportZip(selectedStudents, 'front', 'Menyiapkan ID Card depan terpilih…')}
            >
              <FileArchive className="mr-1.5 size-3.5 shrink-0" />
              <span className="truncate">Depan Pilih ({selectedStudents.length})</span>
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="h-9 text-[11px] sm:h-8 sm:text-xs"
              disabled={exportState.active || filteredStudents.length === 0}
              onClick={() => exportZip(filteredStudents, 'front', 'Menyiapkan semua ID Card depan…')}
            >
              <Download className="mr-1.5 size-3.5 shrink-0" />
              <span className="truncate">Semua Depan ({filteredStudents.length})</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-9 text-[11px] sm:h-8 sm:text-xs"
              disabled={exportState.active || selectedStudents.length === 0}
              onClick={() => exportZip(selectedStudents, 'qr', 'Menyiapkan QR Code terpilih…')}
            >
              <QrCode className="mr-1.5 size-3.5 shrink-0" />
              <span className="truncate">QR Pilih ({selectedStudents.length})</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-9 text-[11px] sm:h-8 sm:text-xs"
              disabled={exportState.active || filteredStudents.length === 0}
              onClick={() => exportZip(filteredStudents, 'qr', 'Menyiapkan semua QR Code…')}
            >
              <QrCode className="mr-1.5 size-3.5 shrink-0" />
              <span className="truncate">Semua QR ({filteredStudents.length})</span>
            </Button>
          </div>

          {exportState.active && (
            <div className="space-y-1.5 rounded-lg border bg-primary/5 p-3">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="flex items-center gap-2">
                  <Loader2 className="size-3.5 animate-spin text-primary" />
                  {exportState.label}
                </span>
                <span className="font-mono">
                  {exportState.current} / {exportState.total}
                </span>
              </div>
              <Progress
                value={exportState.total > 0 ? Math.round((exportState.current / exportState.total) * 100) : 0}
              />
            </div>
          )}

          {/* Filter Bar 1 Baris di Laptop */}
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, NIS, NISN, atau kelas…"
                className="h-9 pl-8 text-xs"
              />
            </div>
            <Select value={classroomFilter} onValueChange={setClassroomFilter}>
              <SelectTrigger className="h-9 w-full text-xs md:w-48">
                <SelectValue placeholder="Semua Kelas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kelas</SelectItem>
                {classrooms.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedIds.size > 0 && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-9 text-xs shrink-0"
                onClick={() => setSelectedIds(new Set())}
              >
                Bersihkan Pilihan
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allFilteredSelected}
                      onCheckedChange={toggleSelectAllFiltered}
                      aria-label="Pilih semua siswa terfilter"
                    />
                  </TableHead>
                  <TableHead>Siswa</TableHead>
                  <TableHead>NIS / NISN</TableHead>
                  <TableHead>Kelas</TableHead>
                  <TableHead>QR Pribadi</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-10 text-center text-xs text-muted-foreground">
                      Tidak ada siswa aktif yang cocok dengan filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredStudents.map((s) => {
                    const isPreviewed = s.id === previewStudent.id;
                    const initials = s.name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() ?? '')
                      .join('');
                    return (
                      <TableRow
                        key={s.id}
                        className={isPreviewed ? 'bg-primary/5' : undefined}
                      >
                        <TableCell>
                          <Checkbox
                            checked={selectedIds.has(s.id)}
                            onCheckedChange={() => toggleStudent(s.id)}
                            aria-label={`Pilih ${s.name}`}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <Avatar className="size-8">
                              <AvatarImage src={s.avatarUrl ?? undefined} alt={s.name} />
                              <AvatarFallback className="text-[11px] font-semibold">
                                {initials || 'S'}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-foreground">{s.name}</p>
                              {isPreviewed && (
                                <span className="text-[10px] font-medium text-primary">
                                  Sedang dipratinjau
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs font-mono">
                          <div>{s.nis}</div>
                          {s.nisn && <div className="text-[10px] text-muted-foreground">{s.nisn}</div>}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[11px]">
                            {s.classroomName || 'Belum Ditempatkan'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px]"
                          >
                            Aktif
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              size="sm"
                              variant={isPreviewed ? 'default' : 'ghost'}
                              className="h-7 px-2 text-xs"
                              onClick={() => setPreviewStudentId(s.id)}
                              title="Pratinjau di Lanyard 3D"
                            >
                              <Eye className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              onClick={() => downloadSingleQr(s)}
                              title="Unduh QR Code saja"
                            >
                              <QrCode className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              onClick={() => downloadSingleFront(s)}
                              title="Unduh ID Card depan siswa"
                            >
                              <Download className="size-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
