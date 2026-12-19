'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Camera,
  KeyRound,
  Loader2,
  Lock,
  Pencil,
  Save,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import { uploadMyAvatarAction, removeMyAvatarAction } from '@/actions/profile.actions';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { ROLE_LABELS, type UserRole } from '@/constants/auth';
import { parseStrictYMD } from '@/constants/teacher';
import { cn } from '@/lib/utils';

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
export const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const EMPTY_SELECT = '__none__';

export interface ProfileQuickMetaItem {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  mono?: boolean;
}

export function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || 'SD'
  );
}

export function formatIndonesianDate(dateStr: string | null | undefined): string | null {
  const parsed = parseStrictYMD(dateStr);
  if (!parsed) return null;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(parsed.year, parsed.month - 1, parsed.day));
}

export function optionLabel(
  options: readonly { value: string; label: string }[],
  value: string | null | undefined
): string | null {
  if (!value) return null;
  return options.find((opt) => opt.value === value)?.label ?? value;
}

export function isSyntheticEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return (
    email.endsWith('@siswa.sdit-fajar.sch.id') ||
    email.endsWith('@wali.sdit-fajar.sch.id')
  );
}

export function DetailField({
  label,
  value,
  mono,
  locked,
  className,
}: {
  label: string;
  value?: React.ReactNode;
  mono?: boolean;
  locked?: boolean;
  className?: string;
}) {
  const hasValue = value !== null && value !== undefined && value !== '';
  return (
    <div className={cn('space-y-1 min-w-0', className)}>
      <div className="flex items-center gap-1.5 min-w-0">
        <p className="text-[11px] font-medium text-muted-foreground truncate">{label}</p>
        {locked && (
          <Lock
            className="size-3 shrink-0 text-muted-foreground/70"
            aria-label="Dikelola Admin"
          />
        )}
      </div>
      <div
        className={cn(
          'text-xs sm:text-[13px] font-medium text-foreground break-words',
          mono && 'font-mono font-normal',
          !hasValue && 'text-muted-foreground font-normal italic'
        )}
      >
        {hasValue ? value : '-'}
      </div>
    </div>
  );
}

export function ReadOnlyHint({ label = 'Dikelola Admin' }: { label?: string }) {
  return (
    <Badge
      variant="outline"
      className="gap-1 px-2 py-0.5 text-[10px] font-normal text-muted-foreground shrink-0"
    >
      <Lock className="size-3" />
      {label}
    </Badge>
  );
}

export function EditableHint({ label = 'Dapat Diedit' }: { label?: string }) {
  return (
    <Badge
      variant="outline"
      className="gap-1 px-2 py-0.5 text-[10px] font-medium border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 shrink-0"
    >
      <Pencil className="size-2.5" />
      {label}
    </Badge>
  );
}

export function LockedFieldsGroup({
  title = 'Data Resmi (Dikelola Admin)',
  description,
  children,
  className,
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-lg border border-dashed border-border/80 bg-muted/35 p-3.5 space-y-3 min-w-0',
        className
      )}
    >
      <div className="space-y-0.5">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
          <Lock className="size-3 shrink-0" />
          <span>{title}</span>
        </div>
        {description && (
          <p className="text-[11px] text-muted-foreground/90 leading-relaxed">{description}</p>
        )}
      </div>
      {children}
    </div>
  );
}

export function ProfileSectionCard({
  icon: Icon,
  title,
  description,
  action,
  children,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'rounded-xl border border-border/80 bg-card p-4 sm:p-5 space-y-4 min-w-0 shadow-2xs',
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-border/60">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="size-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground leading-snug">{title}</h2>
            {description && (
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                {description}
              </p>
            )}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-[11px] font-medium text-destructive">{message}</p>;
}

/** Baris aksi atas/bawah yang seragam saat mode edit aktif. */
export function EditModeBar({
  description,
  isPending,
  onCancel,
  saveLabel = 'Simpan Perubahan',
  variant = 'top',
}: {
  description?: string;
  isPending: boolean;
  onCancel: () => void;
  saveLabel?: string;
  variant?: 'top' | 'bottom';
}) {
  if (variant === 'bottom') {
    return (
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 rounded-xl border border-border/80 bg-card px-4 py-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 sm:h-8 text-xs w-full sm:w-auto"
          disabled={isPending}
          onClick={onCancel}
        >
          Batal
        </Button>
        <Button
          type="submit"
          size="sm"
          className="h-9 sm:h-8 text-xs gap-1.5 w-full sm:w-auto"
          disabled={isPending}
        >
          {isPending ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Save className="size-3.5" />
          )}
          {saveLabel}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
      <p className="text-xs text-foreground leading-relaxed">
        {description ?? 'Mode edit aktif — kolom bertanda ikon gembok dikelola oleh Admin.'}
      </p>
      <div className="flex items-center gap-2 shrink-0">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 text-xs flex-1 sm:flex-none"
          disabled={isPending}
          onClick={onCancel}
        >
          Batal
        </Button>
        <Button
          type="submit"
          size="sm"
          className="h-8 text-xs gap-1.5 flex-1 sm:flex-none"
          disabled={isPending}
        >
          {isPending ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Save className="size-3.5" />
          )}
          {saveLabel}
        </Button>
      </div>
    </div>
  );
}

/** Class pembungkus TabsList agar scrollable di layar sempit dan rapi di laptop/desktop. */
export const PROFILE_TABS_WRAPPER_CLASS = 'overflow-x-auto pb-0.5 -mx-1 px-1';
export const PROFILE_TABS_LIST_CLASS =
  'inline-flex h-9 w-max min-w-full sm:w-auto sm:min-w-0 justify-start bg-muted/70 p-1';

interface ProfileSidebarCardProps {
  name: string;
  subtitle: string;
  role: UserRole;
  avatarUrl: string | null;
  onAvatarChange: (url: string | null) => void;
  statusBadge: React.ReactNode;
  extraBadges?: React.ReactNode;
  quickMeta: ProfileQuickMetaItem[];
  canEdit: boolean;
  editMode: boolean;
  onToggleEdit: () => void;
  onOpenPassword: () => void;
}

export function ProfileSidebarCard({
  name,
  subtitle,
  role,
  avatarUrl,
  onAvatarChange,
  statusBadge,
  extraBadges,
  quickMeta,
  canEdit,
  editMode,
  onToggleEdit,
  onOpenPassword,
}: ProfileSidebarCardProps) {
  const router = useRouter();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [avatarPending, startAvatarTransition] = React.useTransition();
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [confirmRemoveOpen, setConfirmRemoveOpen] = React.useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      toast.error('Format foto harus JPG, PNG, atau WebP.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('Ukuran foto maksimal 5 MB.');
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    startAvatarTransition(async () => {
      const res = await uploadMyAvatarAction(formData);
      if (res.success) {
        onAvatarChange(res.data.avatar_url);
        toast.success(res.message ?? 'Foto profil berhasil diperbarui.');
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleRemoveAvatar = () => {
    startAvatarTransition(async () => {
      const res = await removeMyAvatarAction();
      if (res.success) {
        onAvatarChange(null);
        setConfirmRemoveOpen(false);
        toast.success(res.message ?? 'Foto profil berhasil dihapus.');
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  return (
    <>
      <div className="rounded-xl border border-border/80 bg-card shadow-xs overflow-hidden">
        {/* Accent Header */}
        <div className="h-16 bg-gradient-to-br from-primary/15 via-primary/8 to-transparent border-b border-border/50" />

        <div className="px-4 pb-5 sm:px-5 space-y-4">
          {/* Avatar + Identitas Utama */}
          <div className="flex flex-col items-center text-center">
            <div className="relative -mt-12 shrink-0">
              {avatarUrl ? (
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="group relative block rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Perbesar foto profil"
                >
                  <Avatar className="size-24 ring-4 ring-card border border-border/80 shadow-sm">
                    <AvatarImage
                      src={avatarUrl}
                      alt={`Foto ${name}`}
                      className="object-cover"
                    />
                    <AvatarFallback className="bg-primary/10 text-primary text-2xl font-semibold">
                      {getInitials(name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                    <ZoomIn className="size-5 text-white" />
                  </span>
                </button>
              ) : (
                <Avatar className="size-24 ring-4 ring-card border border-border/80 shadow-sm">
                  <AvatarFallback className="bg-primary/10 text-primary text-2xl font-semibold">
                    {getInitials(name)}
                  </AvatarFallback>
                </Avatar>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={avatarPending}
                aria-label={avatarUrl ? 'Ganti foto profil' : 'Unggah foto profil'}
                title={avatarUrl ? 'Ganti foto profil' : 'Unggah foto profil'}
                className="absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-sm transition-transform hover:scale-105 disabled:opacity-60 cursor-pointer"
              >
                {avatarPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Camera className="size-3.5" />
                )}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={handleFileChange}
              />
            </div>

            <div className="mt-3 w-full space-y-1">
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-foreground leading-snug break-words">
                {name}
              </h2>
              <p className="text-xs text-muted-foreground font-mono break-all leading-relaxed">
                {subtitle}
              </p>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <Badge variant="secondary" className="text-[11px] font-medium">
                {ROLE_LABELS[role]}
              </Badge>
              {statusBadge}
              {extraBadges}
            </div>

            {/* Kontrol Foto Kompak */}
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-xs gap-1.5"
                disabled={avatarPending}
                onClick={() => fileInputRef.current?.click()}
              >
                {avatarPending ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Upload className="size-3" />
                )}
                {avatarUrl ? 'Ganti Foto' : 'Unggah Foto'}
              </Button>
              {avatarUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs gap-1 text-destructive hover:text-destructive hover:bg-destructive/10"
                  disabled={avatarPending}
                  onClick={() => setConfirmRemoveOpen(true)}
                >
                  <Trash2 className="size-3" />
                  Hapus
                </Button>
              )}
            </div>
            <p className="mt-1.5 text-[10px] text-muted-foreground">
              JPG, PNG, WebP · maks. 5 MB
            </p>
          </div>

          {/* Ringkasan Cepat */}
          {quickMeta.length > 0 && (
            <>
              <Separator />
              <div className="space-y-2.5 text-left">
                {quickMeta.map((item) => (
                  <div key={item.label} className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                      <item.icon className="size-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-medium text-muted-foreground leading-tight">
                        {item.label}
                      </p>
                      <p
                        className={cn(
                          'text-xs font-medium text-foreground truncate',
                          item.mono && 'font-mono font-normal'
                        )}
                        title={item.value}
                      >
                        {item.value}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Tombol Aksi Utama */}
          <Separator />
          <div className="flex flex-col gap-2">
            {canEdit && (
              <Button
                type="button"
                variant={editMode ? 'outline' : 'default'}
                size="sm"
                className="w-full h-9 text-xs gap-1.5"
                onClick={onToggleEdit}
              >
                {editMode ? (
                  <>
                    <X className="size-3.5" />
                    Batal Edit
                  </>
                ) : (
                  <>
                    <Pencil className="size-3.5" />
                    Edit Profil
                  </>
                )}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full h-9 text-xs gap-1.5"
              onClick={onOpenPassword}
            >
              <KeyRound className="size-3.5" />
              Ganti Password
            </Button>
          </div>
        </div>
      </div>

      {/* Preview Lightbox Foto Profil */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="sm:max-w-md p-3">
          <DialogTitle className="sr-only">Foto Profil {name}</DialogTitle>
          <DialogDescription className="sr-only">
            Pratinjau ukuran penuh foto profil {name}.
          </DialogDescription>
          {avatarUrl && (
            <div className="overflow-hidden rounded-lg bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={avatarUrl}
                alt={`Foto profil ${name}`}
                className="w-full max-h-[75vh] object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmRemoveOpen}
        onOpenChange={setConfirmRemoveOpen}
        title="Hapus Foto Profil?"
        description="Foto profil Anda akan dihapus permanen dari penyimpanan dan diganti dengan inisial nama."
        confirmLabel="Hapus Foto"
        pendingLabel="Menghapus..."
        pending={avatarPending}
        onConfirm={handleRemoveAvatar}
      />
    </>
  );
}
