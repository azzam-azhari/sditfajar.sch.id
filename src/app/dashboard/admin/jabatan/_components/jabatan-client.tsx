'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { CheckCircle2, MoreHorizontal, Pencil, Plus, Trash2, XCircle } from 'lucide-react';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { ZebraDataTable, type ZebraColumn } from '@/components/common/zebra-data-table';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PERMISSION_LABELS, PERMISSION_ROUTE_HINTS, isPermission, type Permission } from '@/constants/permissions';
import {
  POSITION_CATEGORIES,
  POSITION_CATEGORY_LABELS,
} from '@/validations/position.schema';
import {
  createPositionAction,
  deletePositionAction,
  togglePositionStatusAction,
  updatePositionAction,
} from '@/actions/position.actions';
import type { ActionResult } from '@/types/action.types';

export interface PositionItem {
  id: string;
  code: string;
  name: string;
  category: string;
  description: string | null;
  is_active: boolean;
  position_permissions: { permission_code: string }[] | null;
}

export interface PermissionOption {
  code: string;
  name: string;
  description: string | null;
}

interface Props {
  positions: PositionItem[];
  permissions: PermissionOption[];
  /** Jumlah guru pemegang aktif per id jabatan. */
  holderCounts: Record<string, number>;
  /** Hanya super admin yang boleh mengatur hak akses jabatan. */
  canManagePermissions: boolean;
}

type PositionForm = {
  id: string | null;
  code: string;
  name: string;
  category: string;
  description: string;
  is_active: boolean;
  permissions: Permission[];
};

const EMPTY_FORM: PositionForm = {
  id: null,
  code: '',
  name: '',
  category: 'lainnya',
  description: '',
  is_active: true,
  permissions: [],
};

function categoryLabel(category: string) {
  return POSITION_CATEGORY_LABELS[category as keyof typeof POSITION_CATEGORY_LABELS] ?? category;
}

function positionPermissions(position: PositionItem): Permission[] {
  return (position.position_permissions ?? []).map((pp) => pp.permission_code).filter(isPermission);
}

/** Ubah nama jabatan menjadi kode snake_case yang valid untuk positions.code. */
function slugifyPositionCode(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^[^a-z]+/, '')
    .replace(/_+$/, '')
    .slice(0, 40);
}

export function JabatanClient({ positions, permissions, holderCounts, canManagePermissions }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  // Dialog jabatan (buat/edit)
  const [form, setForm] = React.useState<PositionForm | null>(null);
  const [codeEdited, setCodeEdited] = React.useState(false);
  // Dialog hapus jabatan
  const [deleting, setDeleting] = React.useState<PositionItem | null>(null);
  const pagination = useTablePagination(positions);

  const run = (action: () => Promise<ActionResult<unknown>>, onSuccess?: () => void) => {
    startTransition(async () => {
      const res = await action();
      if (res.success) {
        toast.success(res.message ?? 'Berhasil disimpan.');
        onSuccess?.();
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  const openCreate = () => {
    setCodeEdited(false);
    setForm({ ...EMPTY_FORM });
  };
  const openEdit = (position: PositionItem) => {
    setCodeEdited(true);
    setForm({
      id: position.id,
      code: position.code,
      name: position.name,
      category: position.category,
      description: position.description ?? '',
      is_active: position.is_active,
      permissions: positionPermissions(position),
    });
  };

  const submitPosition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const payload = {
      name: form.name,
      category: form.category as (typeof POSITION_CATEGORIES)[number],
      description: form.description || null,
      is_active: form.is_active,
      // Selain super admin, hak akses tidak dikirim sehingga tidak diubah server.
      ...(canManagePermissions ? { permissions: form.permissions } : {}),
    };
    run(
      () => (form.id ? updatePositionAction({ id: form.id, ...payload }) : createPositionAction({ code: form.code, ...payload })),
      () => setForm(null)
    );
  };

  const togglePermission = (code: Permission, checked: boolean) =>
    setForm((prev) =>
      prev
        ? {
            ...prev,
            permissions: checked ? [...new Set([...prev.permissions, code])] : prev.permissions.filter((p) => p !== code),
          }
        : prev
    );

  const positionColumns: ZebraColumn<PositionItem>[] = [
    {
      header: 'Jabatan',
      cardSlot: 'title',
      cell: (item) => (
        <div>
          <span className="font-semibold text-xs text-foreground block">{item.name}</span>
          <span className="text-[11px] text-muted-foreground font-mono">{item.code}</span>
        </div>
      ),
    },
    {
      header: 'Kategori',
      cell: (item) => <span className="text-xs text-muted-foreground">{categoryLabel(item.category)}</span>,
    },
    {
      header: 'Hak Akses',
      cardSlot: 'full',
      cell: (item) => {
        const codes = positionPermissions(item);
        return codes.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {codes.map((code) => (
              <Badge key={code} variant="secondary" className="text-[10px]">
                {PERMISSION_LABELS[code]}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground italic">Tanpa hak akses khusus</span>
        );
      },
    },
    {
      header: 'Guru',
      isMono: true,
      align: 'center',
      cell: (item) => <span className="font-mono text-xs">{holderCounts[item.id] ?? 0}</span>,
    },
    {
      header: 'Status',
      cell: (item) =>
        item.is_active ? (
          <span className="text-xs text-emerald-600 font-medium">Aktif</span>
        ) : (
          <span className="text-xs text-muted-foreground font-medium">Nonaktif</span>
        ),
    },
    {
      header: 'Aksi',
      align: 'right',
      cardSlot: 'footer',
      cell: (item) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-7 p-0 text-muted-foreground" aria-label={`Aksi jabatan ${item.name}`}>
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>Aksi Jabatan</DropdownMenuLabel>
            <DropdownMenuItem className="cursor-pointer" onClick={() => openEdit(item)}>
              <Pencil className="size-3.5 mr-2" />
              {canManagePermissions ? 'Edit & Hak Akses' : 'Edit Jabatan'}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="cursor-pointer"
              disabled={isPending}
              onClick={() => run(() => togglePositionStatusAction(item.id, !item.is_active))}
            >
              {item.is_active ? (
                <>
                  <XCircle className="size-3.5 mr-2 text-rose-600" />
                  Nonaktifkan
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-3.5 mr-2 text-emerald-600" />
                  Aktifkan
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="cursor-pointer text-rose-600" onClick={() => setDeleting(item)}>
              <Trash2 className="size-3.5 mr-2" />
              Hapus
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button size="sm" className="text-xs h-9" onClick={openCreate}>
          <Plus className="size-3.5 mr-1.5" />
          Buat Jabatan Baru
        </Button>
      </div>
      <ZebraDataTable
        data={pagination.paginatedItems}
        columns={positionColumns}
        keyExtractor={(item) => item.id}
        emptyText="Belum ada jabatan."
        mobileCards
      />
      <DataTablePagination {...pagination.paginationProps} />

      {/* Dialog buat/edit jabatan */}
      <Dialog open={form !== null} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">{form?.id ? 'Edit Jabatan' : 'Buat Jabatan Baru'}</DialogTitle>
            <DialogDescription className="text-xs">
              {canManagePermissions
                ? 'Hak akses menentukan menu dan data yang bisa dibuka guru pemegang jabatan ini.'
                : 'Hak akses jabatan diatur oleh super admin.'}
            </DialogDescription>
          </DialogHeader>
          {form && (
            <form onSubmit={submitPosition} className="space-y-3.5 py-1">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="position-name" className="text-xs">Nama Jabatan</Label>
                  <Input
                    id="position-name"
                    className="h-8 text-xs"
                    value={form.name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setForm((prev) =>
                        prev
                          ? {
                              ...prev,
                              name: nextName,
                              code: !prev.id && !codeEdited ? slugifyPositionCode(nextName) : prev.code,
                            }
                          : prev
                      );
                    }}
                    placeholder="Operator Sekolah"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="position-code" className="text-xs">Kode</Label>
                  <Input
                    id="position-code"
                    className="h-8 text-xs font-mono"
                    value={form.code}
                    onChange={(e) => {
                      setCodeEdited(true);
                      setForm({ ...form, code: e.target.value.toLowerCase() });
                    }}
                    placeholder="operator_sekolah"
                    disabled={Boolean(form.id)}
                    required
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {form.id ? 'Kode tidak dapat diubah.' : 'Otomatis dari nama; huruf kecil, angka, garis bawah.'}
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Kategori</Label>
                <Select value={form.category} onValueChange={(value) => setForm({ ...form, category: value })}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="w-auto min-w-[max(11rem,var(--radix-select-trigger-width))] max-w-[calc(100vw-2rem)]">
                    {POSITION_CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category} className="text-xs whitespace-nowrap">
                        {POSITION_CATEGORY_LABELS[category]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="position-description" className="text-xs">Deskripsi (opsional)</Label>
                <Textarea
                  id="position-description"
                  className="text-xs min-h-16"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              {canManagePermissions ? (
              <fieldset className="space-y-2">
                <legend className="text-xs font-medium mb-1">Hak Akses Role Guru</legend>
                {permissions.filter((p) => isPermission(p.code)).map((permission) => {
                  const code = permission.code as Permission;
                  return (
                    <label
                      key={code}
                      className="flex items-start gap-2.5 rounded-md border border-border p-2.5 cursor-pointer hover:bg-muted/50"
                    >
                      <Checkbox
                        className="mt-0.5"
                        checked={form.permissions.includes(code)}
                        onCheckedChange={(checked) => togglePermission(code, checked === true)}
                      />
                      <span className="min-w-0 space-y-0.5">
                        <span className="block text-xs font-medium text-foreground">{permission.name}</span>
                        {permission.description && (
                          <span className="block text-[11px] text-muted-foreground">{permission.description}</span>
                        )}
                        <span className="block font-mono text-[10px] text-primary/80">
                          Akses: {PERMISSION_ROUTE_HINTS[code]}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </fieldset>
              ) : form.id ? (
                <div className="space-y-1.5 rounded-md border border-border/80 bg-muted/30 p-2.5">
                  <p className="text-xs font-medium text-foreground">Hak Akses Saat Ini</p>
                  {form.permissions.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {form.permissions.map((code) => (
                        <Badge key={code} variant="secondary" className="text-[10px]">
                          {PERMISSION_LABELS[code]}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] italic text-muted-foreground">Tanpa hak akses khusus</p>
                  )}
                  <p className="text-[11px] text-muted-foreground">Pengaturan hak akses hanya dapat diubah oleh super admin.</p>
                </div>
              ) : null}

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <Checkbox checked={form.is_active} onCheckedChange={(checked) => setForm({ ...form, is_active: checked === true })} />
                Jabatan aktif
              </label>

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setForm(null)}>
                  Batal
                </Button>
                <Button type="submit" size="sm" className="text-xs" disabled={isPending}>
                  {isPending ? 'Menyimpan...' : form.id ? 'Simpan Perubahan' : 'Buat Jabatan'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog hapus jabatan */}
      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Hapus jabatan {deleting?.name}?</DialogTitle>
            <DialogDescription className="text-xs">
              Jabatan yang sudah pernah ditugaskan ke guru tidak dapat dihapus; nonaktifkan saja agar riwayatnya tetap ada.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" className="text-xs" onClick={() => setDeleting(null)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              size="sm"
              className="text-xs"
              disabled={isPending}
              onClick={() => deleting && run(() => deletePositionAction(deleting.id), () => setDeleting(null))}
            >
              {isPending ? 'Menghapus...' : 'Hapus'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
