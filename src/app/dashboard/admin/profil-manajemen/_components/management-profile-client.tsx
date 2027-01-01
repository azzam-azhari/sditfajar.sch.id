'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Eye,
  EyeOff,
  FileText,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  deleteManagementMemberAction,
  reorderManagementMemberAction,
  toggleManagementMemberActiveAction,
  updateManagementPageSettingsAction,
} from '@/actions/management-profile.actions';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { FileDropzone } from '@/components/common/file-dropzone';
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
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import type {
  ManagementMemberItem,
  ManagementPageSettings,
} from '@/lib/data/management-profile';
import {
  uploadFormDataWithProgress,
  type UploadProgressState,
} from '@/lib/upload-with-progress';
import type { ManagementMemberCategory } from '@/validations/management-profile.schema';

export interface TeacherPresetOption {
  id: string;
  name: string;
  avatarUrl: string | null;
  roleHint: string;
  educationHint: string;
  bioHint: string;
}

interface ManagementProfileClientProps {
  initialSettings: ManagementPageSettings;
  initialMembers: ManagementMemberItem[];
  teacherPresets: TeacherPresetOption[];
}

interface MemberFormState {
  category: ManagementMemberCategory;
  name: string;
  roleTitle: string;
  education: string;
  description: string;
  sortOrder: string;
  isActive: boolean;
  presetPhotoUrl: string;
}

const IMAGE_ACCEPT = ['.jpg', '.jpeg', '.png', '.webp'];
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

function formatUpdatedAt(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function sortMembers(list: ManagementMemberItem[]): ManagementMemberItem[] {
  return [...list].sort((a, b) => {
    if (a.category !== b.category) return a.category === 'leader' ? -1 : 1;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

function settingsToForm(settings: ManagementPageSettings) {
  return {
    page_badge: settings.pageBadge,
    page_title: settings.pageTitle,
    page_description: settings.pageDescription,
    leaders_eyebrow: settings.leadersEyebrow,
    leaders_title: settings.leadersTitle,
    teachers_eyebrow: settings.teachersEyebrow,
    teachers_title: settings.teachersTitle,
    teachers_subtitle: settings.teachersSubtitle,
    commitment_title: settings.commitmentTitle,
    commitment_description: settings.commitmentDescription,
  };
}

export function ManagementProfileClient({
  initialSettings,
  initialMembers,
  teacherPresets,
}: ManagementProfileClientProps) {
  const router = useRouter();
  const [members, setMembers] = React.useState<ManagementMemberItem[]>(() =>
    sortMembers(initialMembers)
  );
  const [savedSettings, setSavedSettings] =
    React.useState<ManagementPageSettings>(initialSettings);
  const [settingsForm, setSettingsForm] = React.useState(() =>
    settingsToForm(initialSettings)
  );
  const [teacherSearch, setTeacherSearch] = React.useState('');

  const [isMutating, startTransition] = React.useTransition();
  const [savingSettings, startSavingSettings] = React.useTransition();

  // State dialog tambah/edit anggota
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingMember, setEditingMember] =
    React.useState<ManagementMemberItem | null>(null);
  const [memberForm, setMemberForm] = React.useState<MemberFormState>({
    category: 'leader',
    name: '',
    roleTitle: '',
    education: '',
    description: '',
    sortOrder: '1',
    isActive: true,
    presetPhotoUrl: '',
  });
  const [selectedPresetId, setSelectedPresetId] = React.useState<string>('');
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = React.useState(false);
  const [isSubmittingMember, setIsSubmittingMember] = React.useState(false);
  const [uploadProgress, setUploadProgress] =
    React.useState<UploadProgressState | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  // State dialog konfirmasi hapus
  const [deleteTarget, setDeleteTarget] =
    React.useState<ManagementMemberItem | null>(null);
  const [isDeleting, startDeleting] = React.useTransition();

  const leaders = React.useMemo(
    () => members.filter((m) => m.category === 'leader'),
    [members]
  );
  const teachers = React.useMemo(
    () => members.filter((m) => m.category === 'teacher'),
    [members]
  );
  const filteredTeachers = React.useMemo(() => {
    const q = teacherSearch.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.roleTitle.toLowerCase().includes(q)
    );
  }, [teachers, teacherSearch]);

  const activeLeaderCount = leaders.filter((l) => l.isActive).length;
  const activeTeacherCount = teachers.filter((t) => t.isActive).length;
  const formattedUpdated = formatUpdatedAt(savedSettings.updatedAt);

  const openCreateDialog = (category: ManagementMemberCategory) => {
    const categoryCount = category === 'leader' ? leaders.length : teachers.length;
    setEditingMember(null);
    setSelectedPresetId('');
    setPhotoFile(null);
    setRemovePhoto(false);
    setUploadProgress(null);
    setMemberForm({
      category,
      name: '',
      roleTitle: '',
      education: '',
      description: '',
      sortOrder: String(categoryCount + 1),
      isActive: true,
      presetPhotoUrl: '',
    });
    setDialogOpen(true);
  };

  const openEditDialog = (member: ManagementMemberItem) => {
    setEditingMember(member);
    setSelectedPresetId('');
    setPhotoFile(null);
    setRemovePhoto(false);
    setUploadProgress(null);
    setMemberForm({
      category: member.category,
      name: member.name,
      roleTitle: member.roleTitle,
      education: member.education ?? '',
      description: member.description ?? '',
      sortOrder: String(member.sortOrder),
      isActive: member.isActive,
      presetPhotoUrl: '',
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    if (isSubmittingMember) return;
    abortRef.current?.abort();
    abortRef.current = null;
    setDialogOpen(false);
    setPhotoFile(null);
    setRemovePhoto(false);
    setUploadProgress(null);
  };

  const handleApplyTeacherPreset = (teacherId: string) => {
    setSelectedPresetId(teacherId);
    const preset = teacherPresets.find((t) => t.id === teacherId);
    if (!preset) return;
    setMemberForm((prev) => ({
      ...prev,
      name: preset.name,
      roleTitle: prev.roleTitle.trim() ? prev.roleTitle : preset.roleHint,
      education:
        prev.category === 'leader' && !prev.education.trim()
          ? preset.educationHint
          : prev.education,
      description:
        prev.category === 'leader' && !prev.description.trim()
          ? preset.bioHint
          : prev.description,
      presetPhotoUrl: preset.avatarUrl ?? '',
    }));
    if (preset.avatarUrl) {
      setPhotoFile(null);
      setRemovePhoto(false);
    }
  };

  const handleSubmitMember = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmittingMember) return;

    const formData = new FormData();
    formData.append(
      'payload',
      JSON.stringify({
        id: editingMember?.id,
        removePhoto,
        values: {
          category: memberForm.category,
          name: memberForm.name,
          role_title: memberForm.roleTitle,
          education: memberForm.category === 'leader' ? memberForm.education : '',
          description: memberForm.category === 'leader' ? memberForm.description : '',
          sort_order: Number(memberForm.sortOrder) || 0,
          is_active: memberForm.isActive,
          preset_photo_url: !photoFile && !removePhoto ? memberForm.presetPhotoUrl : '',
        },
      })
    );
    if (photoFile) {
      formData.append('file', photoFile);
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsSubmittingMember(true);
    setUploadProgress(
      photoFile
        ? {
            phase: 'uploading',
            percent: 0,
            loadedBytes: 0,
            totalBytes: photoFile.size,
            bytesPerSecond: 0,
            etaSeconds: null,
            fileName: photoFile.name,
            label: 'Mengunggah foto…',
          }
        : null
    );

    const res = await uploadFormDataWithProgress<ManagementMemberItem>(
      '/api/uploads/management-member',
      formData,
      {
        signal: controller.signal,
        fileName: photoFile?.name,
        uploadingLabel: 'Mengunggah foto…',
        processingLabel: 'Menyimpan data…',
        onProgress: photoFile ? (state) => setUploadProgress(state) : undefined,
      }
    );

    abortRef.current = null;
    setIsSubmittingMember(false);

    if (res.cancelled) {
      setUploadProgress(null);
      return;
    }

    if (res.success) {
      setMembers((prev) => {
        const exists = prev.some((m) => m.id === res.data.id);
        const next = exists
          ? prev.map((m) => (m.id === res.data.id ? res.data : m))
          : [...prev, res.data];
        return sortMembers(next);
      });
      toast.success(res.message);
      setDialogOpen(false);
      setPhotoFile(null);
      setRemovePhoto(false);
      setUploadProgress(null);
      router.refresh();
    } else {
      setUploadProgress(null);
      toast.error(res.error);
    }
  };

  const handleToggleActive = (member: ManagementMemberItem) => {
    startTransition(async () => {
      const res = await toggleManagementMemberActiveAction(
        member.id,
        !member.isActive
      );
      if (res.success) {
        setMembers((prev) =>
          prev.map((m) => (m.id === res.data.id ? res.data : m))
        );
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleReorder = (member: ManagementMemberItem, direction: 'up' | 'down') => {
    startTransition(async () => {
      const res = await reorderManagementMemberAction(member.id, direction);
      if (res.success) {
        setMembers((prev) => {
          const others = prev.filter((m) => m.category !== member.category);
          return sortMembers([...others, ...res.data]);
        });
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    startDeleting(async () => {
      const res = await deleteManagementMemberAction(deleteTarget.id);
      if (res.success) {
        setMembers((prev) => prev.filter((m) => m.id !== deleteTarget.id));
        toast.success(res.message);
        setDeleteTarget(null);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleResetSettings = () => {
    setSettingsForm(settingsToForm(savedSettings));
  };

  const handleSaveSettings = (event: React.FormEvent) => {
    event.preventDefault();
    startSavingSettings(async () => {
      const res = await updateManagementPageSettingsAction(settingsForm);
      if (res.success) {
        setSavedSettings(res.data);
        setSettingsForm(settingsToForm(res.data));
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const existingPhotoPreview =
    memberForm.presetPhotoUrl || editingMember?.photoUrl || null;

  return (
    <>
      <Tabs defaultValue="leaders" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 sm:w-auto sm:inline-flex">
          <TabsTrigger value="leaders" className="gap-1.5 text-xs">
            <UserRound className="size-3.5" />
            <span>Pimpinan ({leaders.length})</span>
          </TabsTrigger>
          <TabsTrigger value="teachers" className="gap-1.5 text-xs">
            <Users className="size-3.5" />
            <span>Dewan Guru ({teachers.length})</span>
          </TabsTrigger>
          <TabsTrigger value="settings" className="gap-1.5 text-xs">
            <FileText className="size-3.5" />
            <span>Teks Halaman</span>
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: PIMPINAN SEKOLAH */}
        <TabsContent value="leaders" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              Menampilkan <span className="font-semibold text-foreground">{activeLeaderCount}</span>{' '}
              dari {leaders.length} pimpinan aktif di halaman publik.
            </p>
            <Button
              type="button"
              size="sm"
              className="text-xs"
              onClick={() => openCreateDialog('leader')}
            >
              <Plus className="size-3.5" />
              <span>Tambah Pimpinan</span>
            </Button>
          </div>

          {leaders.length === 0 ? (
            <Card className="border-dashed border-border/80">
              <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
                <UserRound className="size-8 text-muted-foreground/60" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    Belum ada data pimpinan sekolah
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Tambahkan pimpinan sekolah, wakil kepala, atau koordinator yang ingin ditampilkan.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="text-xs"
                  onClick={() => openCreateDialog('leader')}
                >
                  <Plus className="size-3.5" />
                  <span>Tambah Pimpinan Pertama</span>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {leaders.map((leader, index) => (
                <Card
                  key={leader.id}
                  className={`border-border/80 transition-opacity ${
                    leader.isActive ? '' : 'opacity-70'
                  }`}
                >
                  <CardContent className="flex gap-4 p-4 sm:p-5">
                    <div className="relative aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-lg border border-border/60 bg-muted sm:w-24">
                      {leader.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={leader.photoUrl}
                          alt={`Foto ${leader.name}`}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 via-primary/5 to-transparent">
                          <UserRound className="size-8 text-primary/45" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className="border-primary/25 bg-primary/10 text-[10px] font-semibold uppercase tracking-wider text-primary"
                        >
                          {leader.roleTitle}
                        </Badge>
                        <Badge
                          variant={leader.isActive ? 'secondary' : 'outline'}
                          className="text-[10px]"
                        >
                          {leader.isActive ? 'Tampil' : 'Disembunyikan'}
                        </Badge>
                        <span className="ml-auto font-mono text-[11px] text-muted-foreground">
                          #{index + 1}
                        </span>
                      </div>

                      <h3 className="truncate text-sm font-bold text-foreground">
                        {leader.name}
                      </h3>

                      {leader.education && (
                        <p className="rounded border border-border/50 bg-muted/30 px-2 py-1 font-mono text-[11px] text-muted-foreground">
                          {leader.education}
                        </p>
                      )}

                      {leader.description && (
                        <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                          {leader.description}
                        </p>
                      )}

                      <ButtonGroup className="flex-wrap pt-1" aria-label={`Aksi ${leader.name}`}>
                        <ButtonGroup>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            disabled={isMutating || index === 0}
                            onClick={() => handleReorder(leader, 'up')}
                            title="Geser ke atas"
                          >
                            <ArrowUp className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            disabled={isMutating || index === leaders.length - 1}
                            onClick={() => handleReorder(leader, 'down')}
                            title="Geser ke bawah"
                          >
                            <ArrowDown className="size-3.5" />
                          </Button>
                        </ButtonGroup>
                        <ButtonGroup>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 px-2.5 text-xs"
                            disabled={isMutating}
                            onClick={() => handleToggleActive(leader)}
                          >
                            {leader.isActive ? (
                              <>
                                <EyeOff className="size-3.5" />
                                <span>Sembunyikan</span>
                              </>
                            ) : (
                              <>
                                <Eye className="size-3.5" />
                                <span>Tampilkan</span>
                              </>
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 px-2.5 text-xs"
                            disabled={isMutating}
                            onClick={() => openEditDialog(leader)}
                          >
                            <Pencil className="size-3.5" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                            disabled={isMutating}
                            onClick={() => setDeleteTarget(leader)}
                          >
                            <Trash2 className="size-3.5" />
                            <span>Hapus</span>
                          </Button>
                        </ButtonGroup>
                      </ButtonGroup>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* TAB 2: DEWAN GURU */}
        <TabsContent value="teachers" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={teacherSearch}
                onChange={(e) => setTeacherSearch(e.target.value)}
                placeholder="Cari nama atau peran guru..."
                className="h-8 pl-8 text-xs"
              />
            </div>
            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <p className="text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">{activeTeacherCount}</span>/
                {teachers.length} tampil
              </p>
              <Button
                type="button"
                size="sm"
                className="text-xs"
                onClick={() => openCreateDialog('teacher')}
              >
                <Plus className="size-3.5" />
                <span>Tambah Guru</span>
              </Button>
            </div>
          </div>

          {filteredTeachers.length === 0 ? (
            <Card className="border-dashed border-border/80">
              <CardContent className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                <BookOpen className="size-8 text-muted-foreground/60" />
                <p className="text-sm font-medium text-foreground">
                  {teacherSearch.trim()
                    ? 'Tidak ada guru yang cocok dengan pencarian'
                    : 'Belum ada data dewan guru'}
                </p>
                {!teacherSearch.trim() && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mt-1 text-xs"
                    onClick={() => openCreateDialog('teacher')}
                  >
                    <Plus className="size-3.5" />
                    <span>Tambah Guru Pertama</span>
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {filteredTeachers.map((teacher) => {
                const realIndex = teachers.findIndex((t) => t.id === teacher.id);
                return (
                  <Card
                    key={teacher.id}
                    className={`border-border/80 transition-opacity ${
                      teacher.isActive ? '' : 'opacity-70'
                    }`}
                  >
                    <CardContent className="flex h-full flex-col gap-3 p-4">
                      <div className="flex items-start gap-3">
                        <div className="relative aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-lg border border-border/60 bg-muted">
                          {teacher.photoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={teacher.photoUrl}
                              alt={`Foto ${teacher.name}`}
                              className="h-full w-full object-cover object-top"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 via-primary/5 to-transparent">
                              <UserRound className="size-5 text-primary/45" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="truncate text-sm font-semibold text-foreground">
                              {teacher.name}
                            </h3>
                            <Badge
                              variant={teacher.isActive ? 'secondary' : 'outline'}
                              className="shrink-0 text-[10px]"
                            >
                              {teacher.isActive ? 'Tampil' : 'Sembunyi'}
                            </Badge>
                          </div>
                          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                            <BookOpen className="mt-0.5 size-3.5 shrink-0 text-primary" />
                            <span className="line-clamp-2">{teacher.roleTitle}</span>
                          </p>
                        </div>
                      </div>

                      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border/60 pt-2.5">
                        <ButtonGroup aria-label={`Aksi ${teacher.name}`}>
                          <ButtonGroup>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              disabled={isMutating || realIndex <= 0}
                              onClick={() => handleReorder(teacher, 'up')}
                              title="Geser ke atas"
                            >
                              <ArrowUp className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              disabled={isMutating || realIndex >= teachers.length - 1}
                              onClick={() => handleReorder(teacher, 'down')}
                              title="Geser ke bawah"
                            >
                              <ArrowDown className="size-3.5" />
                            </Button>
                          </ButtonGroup>
                          <ButtonGroup>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              disabled={isMutating}
                              onClick={() => handleToggleActive(teacher)}
                              title={teacher.isActive ? 'Sembunyikan' : 'Tampilkan'}
                            >
                              {teacher.isActive ? (
                                <EyeOff className="size-3.5" />
                              ) : (
                                <Eye className="size-3.5" />
                              )}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 gap-1 px-2 text-xs"
                              disabled={isMutating}
                              onClick={() => openEditDialog(teacher)}
                            >
                              <Pencil className="size-3.5" />
                              <span>Edit</span>
                            </Button>
                          </ButtonGroup>
                        </ButtonGroup>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="ml-auto h-7 px-2 text-xs text-destructive hover:text-destructive"
                          disabled={isMutating}
                          onClick={() => setDeleteTarget(teacher)}
                          title="Hapus"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* TAB 3: TEKS & BAGIAN HALAMAN */}
        <TabsContent value="settings">
          <Card className="border-border/80">
            <form onSubmit={handleSaveSettings}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base font-semibold">
                    Teks & Judul Bagian Halaman
                  </CardTitle>
                  {formattedUpdated && (
                    <span className="text-[11px] text-muted-foreground">
                      Terakhir diubah: {formattedUpdated}
                    </span>
                  )}
                </div>
                <CardDescription className="text-xs">
                  Sesuaikan judul, deskripsi, label bagian, dan teks komitmen yang tampil di{' '}
                  <code className="rounded bg-muted px-1 py-0.5">/profil/manajemen</code>.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-6">
                {/* Header halaman */}
                <div className="space-y-4 rounded-xl border border-border/70 bg-muted/15 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Header Halaman
                  </h3>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="page_badge" className="text-xs">
                        Badge Halaman
                      </Label>
                      <Input
                        id="page_badge"
                        value={settingsForm.page_badge}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({
                            ...prev,
                            page_badge: e.target.value,
                          }))
                        }
                        maxLength={60}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="page_title" className="text-xs">
                        Judul Halaman
                      </Label>
                      <Input
                        id="page_title"
                        value={settingsForm.page_title}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({
                            ...prev,
                            page_title: e.target.value,
                          }))
                        }
                        maxLength={120}
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="page_description" className="text-xs">
                        Deskripsi Singkat Header
                      </Label>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {settingsForm.page_description.trim().length}/500
                      </span>
                    </div>
                    <Textarea
                      id="page_description"
                      rows={2}
                      value={settingsForm.page_description}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          page_description: e.target.value,
                        }))
                      }
                      maxLength={500}
                      required
                    />
                  </div>
                </div>

                {/* Bagian Pimpinan */}
                <div className="space-y-4 rounded-xl border border-border/70 bg-muted/15 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Bagian Pimpinan Sekolah
                  </h3>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="leaders_eyebrow" className="text-xs">
                        Label Kecil (Eyebrow)
                      </Label>
                      <Input
                        id="leaders_eyebrow"
                        value={settingsForm.leaders_eyebrow}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({
                            ...prev,
                            leaders_eyebrow: e.target.value,
                          }))
                        }
                        maxLength={80}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="leaders_title" className="text-xs">
                        Judul Bagian Pimpinan
                      </Label>
                      <Input
                        id="leaders_title"
                        value={settingsForm.leaders_title}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({
                            ...prev,
                            leaders_title: e.target.value,
                          }))
                        }
                        maxLength={120}
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* Bagian Dewan Guru */}
                <div className="space-y-4 rounded-xl border border-border/70 bg-muted/15 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Bagian Dewan Guru
                  </h3>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="teachers_eyebrow" className="text-xs">
                        Label Kecil (Eyebrow)
                      </Label>
                      <Input
                        id="teachers_eyebrow"
                        value={settingsForm.teachers_eyebrow}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({
                            ...prev,
                            teachers_eyebrow: e.target.value,
                          }))
                        }
                        maxLength={80}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="teachers_title" className="text-xs">
                        Judul Bagian Dewan Guru
                      </Label>
                      <Input
                        id="teachers_title"
                        value={settingsForm.teachers_title}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({
                            ...prev,
                            teachers_title: e.target.value,
                          }))
                        }
                        maxLength={120}
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="teachers_subtitle" className="text-xs">
                        Subjudul / Catatan Jumlah Guru (Opsional)
                      </Label>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {settingsForm.teachers_subtitle.trim().length}/300
                      </span>
                    </div>
                    <Input
                      id="teachers_subtitle"
                      value={settingsForm.teachers_subtitle}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          teachers_subtitle: e.target.value,
                        }))
                      }
                      maxLength={300}
                      placeholder="Contoh: Didukung oleh 34 guru berkompeten..."
                    />
                  </div>
                </div>

                {/* Komitmen Pendidik */}
                <div className="space-y-4 rounded-xl border border-border/70 bg-muted/15 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Kotak Standar Kualifikasi Pendidik
                  </h3>
                  <div className="space-y-1.5">
                    <Label htmlFor="commitment_title" className="text-xs">
                      Judul Kotak Komitmen
                    </Label>
                    <Input
                      id="commitment_title"
                      value={settingsForm.commitment_title}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          commitment_title: e.target.value,
                        }))
                      }
                      maxLength={120}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="commitment_description" className="text-xs">
                        Isi Paragraf Komitmen
                      </Label>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {settingsForm.commitment_description.trim().length}/1500
                      </span>
                    </div>
                    <Textarea
                      id="commitment_description"
                      rows={4}
                      value={settingsForm.commitment_description}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          commitment_description: e.target.value,
                        }))
                      }
                      maxLength={1500}
                      required
                    />
                  </div>
                </div>
              </CardContent>

              <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetSettings}
                  disabled={savingSettings}
                >
                  <RotateCcw className="size-4" />
                  <span>Reset</span>
                </Button>
                <Button type="submit" disabled={savingSettings}>
                  <Save className="size-4" />
                  <span>
                    {savingSettings ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </span>
                </Button>
              </CardFooter>
            </form>
          </Card>
        </TabsContent>
      </Tabs>

      {/* DIALOG TAMBAH / EDIT ANGGOTA */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => (open ? setDialogOpen(true) : closeDialog())}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">
              {editingMember
                ? memberForm.category === 'leader'
                  ? 'Edit Pimpinan Sekolah'
                  : 'Edit Dewan Guru'
                : memberForm.category === 'leader'
                  ? 'Tambah Pimpinan Sekolah'
                  : 'Tambah Dewan Guru'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {memberForm.category === 'leader'
                ? 'Isi data pimpinan, riwayat pendidikan, deskripsi, dan foto profil yang tampil di halaman publik.'
                : 'Isi nama, peran/wali kelas, dan foto profil yang tampil pada daftar dewan guru.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitMember} className="space-y-4">
            {teacherPresets.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="teacher_preset" className="text-xs">
                  Salin dari Data Guru (Opsional)
                </Label>
                <Select
                  value={selectedPresetId}
                  onValueChange={handleApplyTeacherPreset}
                >
                  <SelectTrigger id="teacher_preset" className="h-9 text-xs">
                    <SelectValue placeholder="Pilih guru aktif untuk mengisi cepat..." />
                  </SelectTrigger>
                  <SelectContent>
                    {teacherPresets.map((preset) => (
                      <SelectItem key={preset.id} value={preset.id} className="text-xs">
                        {preset.name} — {preset.roleHint}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="member_name" className="text-xs">
                Nama Lengkap &amp; Gelar
              </Label>
              <Input
                id="member_name"
                value={memberForm.name}
                onChange={(e) =>
                  setMemberForm((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Contoh: Ummi Nining Juningsih S.Pd."
                maxLength={150}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="member_role" className="text-xs">
                {memberForm.category === 'leader' ? 'Jabatan' : 'Peran / Wali Kelas'}
              </Label>
              <Input
                id="member_role"
                value={memberForm.roleTitle}
                onChange={(e) =>
                  setMemberForm((prev) => ({ ...prev, roleTitle: e.target.value }))
                }
                placeholder={
                  memberForm.category === 'leader'
                    ? 'Contoh: Kepala Sekolah'
                    : 'Contoh: Wali Kelas 1 & Guru Tematik'
                }
                maxLength={150}
                required
              />
            </div>

            {memberForm.category === 'leader' && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="member_education" className="text-xs">
                    Riwayat Pendidikan (Opsional)
                  </Label>
                  <Input
                    id="member_education"
                    value={memberForm.education}
                    onChange={(e) =>
                      setMemberForm((prev) => ({
                        ...prev,
                        education: e.target.value,
                      }))
                    }
                    placeholder="Contoh: S1 PGSD (UPI) • S2 Manajemen Pendidikan"
                    maxLength={300}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="member_description" className="text-xs">
                    Deskripsi Singkat (Opsional)
                  </Label>
                  <Textarea
                    id="member_description"
                    rows={3}
                    value={memberForm.description}
                    onChange={(e) =>
                      setMemberForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    placeholder="Tuliskan pengalaman atau fokus pembinaan..."
                    maxLength={1000}
                  />
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="member_photo" className="text-xs">
                Foto Profil (Opsional)
              </Label>
              <FileDropzone
                id="member_photo"
                file={photoFile}
                onChange={(nextFile) => {
                  setPhotoFile(nextFile);
                  if (nextFile) {
                    setRemovePhoto(false);
                    setMemberForm((prev) => ({ ...prev, presetPhotoUrl: '' }));
                  }
                }}
                accept={IMAGE_ACCEPT}
                maxSizeBytes={IMAGE_MAX_BYTES}
                compressionPreset="avatar"
                existingPreviewUrl={existingPhotoPreview}
                existingFileLabel={
                  memberForm.presetPhotoUrl
                    ? 'Foto dari data guru terpilih'
                    : editingMember?.photoUrl
                      ? memberForm.category === 'leader'
                        ? 'Foto pimpinan tersimpan'
                        : 'Foto guru tersimpan'
                      : null
                }
                markedForRemoval={removePhoto}
                onRemoveExisting={() => {
                  setPhotoFile(null);
                  setRemovePhoto(true);
                  setMemberForm((prev) => ({ ...prev, presetPhotoUrl: '' }));
                }}
                onUndoRemoveExisting={() => setRemovePhoto(false)}
                onReject={(msg) => toast.error(msg)}
                uploadProgress={uploadProgress}
                onCancelUpload={() => abortRef.current?.abort()}
                emptyTitle={
                  memberForm.category === 'leader'
                    ? 'Pilih foto pimpinan'
                    : 'Pilih foto guru'
                }
                emptyDescription="JPG, PNG, atau WebP · maks. 5 MB"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-end">
              <div className="space-y-1.5">
                <Label htmlFor="member_sort_order" className="text-xs">
                  Urutan Tampil
                </Label>
                <Input
                  id="member_sort_order"
                  type="number"
                  min={0}
                  max={9999}
                  step={1}
                  value={memberForm.sortOrder}
                  onChange={(e) =>
                    setMemberForm((prev) => ({
                      ...prev,
                      sortOrder: e.target.value,
                    }))
                  }
                />
              </div>

              <label
                htmlFor="member_is_active"
                className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border/80 bg-muted/20 px-3 text-xs font-medium text-foreground"
              >
                <Checkbox
                  id="member_is_active"
                  checked={memberForm.isActive}
                  onCheckedChange={(checked) =>
                    setMemberForm((prev) => ({
                      ...prev,
                      isActive: checked === true,
                    }))
                  }
                />
                <span>Tampilkan di halaman publik</span>
              </label>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs"
                disabled={isSubmittingMember}
                onClick={closeDialog}
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                className="text-xs"
                disabled={isSubmittingMember}
              >
                <Save className="size-3.5" />
                <span>
                  {isSubmittingMember
                    ? 'Menyimpan...'
                    : editingMember
                      ? 'Simpan Perubahan'
                      : 'Tambahkan'}
                </span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG KONFIRMASI HAPUS */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Anggota Profil Manajemen?"
        description={
          deleteTarget
            ? `Data "${deleteTarget.name}" (${deleteTarget.roleTitle}) akan dihapus permanen dari halaman publik /profil/manajemen.`
            : undefined
        }
        confirmLabel="Hapus Permanen"
        pendingLabel="Menghapus..."
        pending={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
