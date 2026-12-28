'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { debounce, parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { TablePagination } from '@/components/common/table-pagination';
import { ZebraDataTable, ZebraColumn } from '@/components/common/zebra-data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  toggleUserActiveStatusAction,
  resetUserPasswordAction,
  createStaffUserAction,
} from '@/actions/super-admin.actions';
import { Search, UserPlus, KeyRound, CheckCircle2, XCircle, MoreHorizontal } from 'lucide-react';
import { DEFAULT_USER_PAGE_SIZE, parseUserPageSize } from './user-pagination';

const ROLE_FILTER_OPTIONS = [
  { value: 'all', label: 'Semua Role' },
  { value: 'super_admin', label: 'Super Admin' },
  { value: 'admin', label: 'Admin' },
  { value: 'guru', label: 'Guru' },
  { value: 'murid', label: 'Murid' },
  { value: 'wali_murid', label: 'Wali Murid' },
] as const;

interface UserProfileItem {
  id: string;
  name: string;
  email: string | null;
  login_identifier: string;
  role: string;
  is_active: boolean;
  must_change_password: boolean;
  created_at: string;
}

interface UserManagementClientProps {
  /** Satu halaman pengguna yang sudah difilter di server. */
  users: UserProfileItem[];
  total: number;
  page: number;
  pageSize: number;
  filters: { q: string; role: string };
}

export function UserManagementClient({ users, total, page, pageSize, filters }: UserManagementClientProps) {
  const router = useRouter();
  // Filter di URL (?q=&role=&page=&limit=); shallow:false membuat server memuat ulang halaman sesuai filter.
  const [isLoading, startLoading] = React.useTransition();
  const [, setQuery] = useQueryStates(
    { q: parseAsString, role: parseAsString, page: parseAsInteger, limit: parseAsInteger },
    { history: 'replace', shallow: false, startTransition: startLoading }
  );
  const [search, setSearch] = React.useState(filters.q);
  const selectedRole = filters.role;
  const [isPending, startTransition] = React.useTransition();

  const handlePageSizeChange = (value: string) => {
    const nextSize = parseUserPageSize(value);
    setQuery({
      limit: nextSize === DEFAULT_USER_PAGE_SIZE ? null : nextSize,
      page: null,
    });
  };

  // State Dialog Tambah Staf
  const [isAddOpen, setIsAddOpen] = React.useState(false);
  const [stafName, setStafName] = React.useState('');
  const [stafEmail, setStafEmail] = React.useState('');
  const [stafPhone, setStafPhone] = React.useState('');
  const [stafRole, setStafRole] = React.useState<'admin' | 'guru'>('guru');
  const [stafNuptk, setStafNuptk] = React.useState('');

  // State Modal Hasil Reset Password
  const [resetResult, setResetResult] = React.useState<{ name: string; password: string } | null>(null);

  // Filter users

  // Handler Toggle Status Aktif
  const handleToggleStatus = (target: UserProfileItem) => {
    if (target.role === 'super_admin') {
      toast.error('Akun Super Admin tidak dapat diubah status keaktifannya.');
      return;
    }

    startTransition(async () => {
      const res = await toggleUserActiveStatusAction(target.id, !target.is_active);
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  // Handler Reset Password
  const handleResetPassword = (target: UserProfileItem) => {
    startTransition(async () => {
      const res = await resetUserPasswordAction(target.id);
      if (res.success) {
        setResetResult({
          name: target.name,
          password: res.data.temporaryPassword,
        });
        toast.success(res.message);
      } else {
        toast.error(res.error);
      }
    });
  };

  // Handler Tambah Staf Baru
  const handleCreateStaff = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createStaffUserAction({
        name: stafName,
        email: stafEmail,
        phone: stafPhone || null,
        role: stafRole,
        nuptk: stafRole === 'guru' ? stafNuptk.trim() : null,
      });

      if (res.success) {
        toast.success(res.message);
        setIsAddOpen(false);
        setResetResult({
          name: stafName,
          password: res.data.defaultPassword,
        });
        setStafName('');
        setStafEmail('');
        setStafPhone('');
        setStafNuptk('');
      } else {
        toast.error(res.error);
      }
    });
  };

  const columns: ZebraColumn<UserProfileItem>[] = [
    {
      header: 'Nama Pengguna',
      cardSlot: 'title',
      cell: (item) => (
        <div className="min-w-0">
          <span className="font-medium text-foreground block">{item.name}</span>
          <span className="text-[11px] text-muted-foreground font-mono break-all">
            {item.email || item.login_identifier}
          </span>
        </div>
      ),
    },
    {
      header: 'Login ID',
      isMono: true,
      accessorKey: 'login_identifier',
    },
    {
      header: 'Role Resmi',
      cell: (item) => {
        const roleColors: Record<string, string> = {
          super_admin: 'border-purple-500/40 text-purple-600 bg-purple-500/5',
          admin: 'border-blue-500/40 text-blue-600 bg-blue-500/5',
          guru: 'border-emerald-500/40 text-emerald-600 bg-emerald-500/5',
          murid: 'border-amber-500/40 text-amber-600 bg-amber-500/5',
          wali_murid: 'border-rose-500/40 text-rose-600 bg-rose-500/5',
        };

        return (
          <Badge
            variant="outline"
            className={`font-mono text-[11px] ${roleColors[item.role] || ''}`}
          >
            {item.role}
          </Badge>
        );
      },
    },
    {
      header: 'Status Akun',
      cardSlot: 'title',
      cell: (item) => (
        <div className="flex items-center gap-1.5">
          {item.is_active ? (
            <>
              <CheckCircle2 className="size-3.5 text-emerald-600" />
              <span className="text-xs text-emerald-600 font-medium">Aktif</span>
            </>
          ) : (
            <>
              <XCircle className="size-3.5 text-rose-500" />
              <span className="text-xs text-rose-500 font-medium">Nonaktif</span>
            </>
          )}
        </div>
      ),
    },
    {
      header: 'Aksi Super Admin',
      align: 'right',
      cardSlot: 'footer',
      cell: (item) => {
        const isSuperAdmin = item.role === 'super_admin';

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 p-0 text-muted-foreground hover:text-foreground"
                disabled={isPending || isSuperAdmin}
                aria-label={`Aksi akun ${item.name}`}
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>Aksi Akun Pengguna</DropdownMenuLabel>
              <DropdownMenuItem
                disabled={isPending || isSuperAdmin}
                onClick={() => handleResetPassword(item)}
                className="cursor-pointer"
              >
                <KeyRound className="size-3.5 mr-2" />
                Reset Password
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={isPending || isSuperAdmin}
                onClick={() => handleToggleStatus(item)}
                className="cursor-pointer"
              >
                {item.is_active ? (
                  <>
                    <XCircle className="size-3.5 mr-2 text-rose-600" />
                    Nonaktifkan Akun
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-3.5 mr-2 text-emerald-600" />
                    Aktifkan Akun
                  </>
                )}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      {/* Bar Pencarian & Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-1 flex-col sm:flex-row sm:items-center gap-2 min-w-0">
          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Cari nama, login ID, atau email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setQuery({ q: e.target.value || null, page: null }, { limitUrlUpdates: debounce(300) });
              }}
              className="pl-8 text-xs h-9"
            />
          </div>
          <Select
            value={selectedRole}
            onValueChange={(v) => setQuery({ role: v === 'all' ? null : v, page: null })}
          >
            <SelectTrigger aria-label="Filter role pengguna" className="h-9 w-full sm:w-44 shrink-0 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ROLE_FILTER_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button
          size="sm"
          className="text-xs h-9"
          onClick={() => setIsAddOpen(true)}
        >
          <UserPlus className="size-3.5 mr-1.5" />
          Tambah Akun Staf
        </Button>
      </div>

      {/* Tabel Data Pengguna */}
      <div className={cn('space-y-3 transition-opacity', isLoading && 'opacity-60')} aria-busy={isLoading}>
        <ZebraDataTable
          data={users}
          keyExtractor={(u) => u.id}
          mobileCards
          columns={columns}
          emptyText="Tidak ada data pengguna yang sesuai dengan filter pencarian."
        />
        <TablePagination
          page={page}
          pageSize={pageSize}
          total={total}
          pageSizeSelector={
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground whitespace-nowrap">Tampilkan</span>
              <Select value={String(pageSize)} onValueChange={handlePageSizeChange}>
                <SelectTrigger aria-label="Jumlah data per halaman" className="h-8 w-20 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="min-w-20">
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                  <SelectItem value="250">250</SelectItem>
                </SelectContent>
              </Select>
            </div>
          }
        />
      </div>

      {/* Dialog Tambah Staf Baru */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">
              Tambah Pengguna Staf Baru
            </DialogTitle>
            <DialogDescription className="text-xs">
              Buat akun staf (Admin Sekolah atau Tenaga Pendidik / Guru) secara aman.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateStaff} className="space-y-3.5 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Nama Lengkap & Gelar</Label>
              <Input
                required
                placeholder="Contoh: Ustadz Rahmat Hidayat M.Pd"
                value={stafName}
                onChange={(e) => setStafName(e.target.value)}
                className="text-xs h-8"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Alamat Email Resmi</Label>
              <Input
                required
                type="email"
                placeholder="nama@sdit-fajar.sch.id"
                value={stafEmail}
                onChange={(e) => setStafEmail(e.target.value)}
                className="text-xs h-8"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Role Penugasan</Label>
                <Select
                  value={stafRole}
                  onValueChange={(v: 'admin' | 'guru') => setStafRole(v)}
                >
                  <SelectTrigger className="text-xs h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="guru">Tenaga Pendidik (Guru)</SelectItem>
                    <SelectItem value="admin">Administrator Sekolah</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">No. WhatsApp / HP</Label>
                <Input
                  placeholder="0812xxxxxxxx"
                  value={stafPhone}
                  onChange={(e) => setStafPhone(e.target.value)}
                  className="text-xs h-8"
                />
              </div>
            </div>

            {stafRole === 'guru' && (
              <div className="space-y-1">
                <Label htmlFor="staf-nuptk" className="text-xs">NUPTK (wajib, 16 digit)</Label>
                <Input
                  id="staf-nuptk"
                  required
                  inputMode="numeric"
                  pattern="\d{16}"
                  maxLength={16}
                  title="NUPTK terdiri dari 16 digit angka"
                  placeholder="16 digit angka"
                  value={stafNuptk}
                  onChange={(e) => setStafNuptk(e.target.value.replace(/\D/g, ''))}
                  className="text-xs h-8 font-mono"
                />
              </div>
            )}

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={() => setIsAddOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                className="text-xs"
                disabled={isPending}
              >
                {isPending ? 'Menyimpan...' : 'Simpan Akun Staf'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Hasil Reset Password */}
      <Dialog open={!!resetResult} onOpenChange={() => setResetResult(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-emerald-600 flex items-center gap-2">
              <CheckCircle2 className="size-5" />
              Kredensial Password Berhasil Dibuat
            </DialogTitle>
            <DialogDescription className="text-xs">
              Salin password sementara berikut dan serahkan kepada pengguna terkait.
            </DialogDescription>
          </DialogHeader>

          {resetResult && (
            <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2 text-xs">
              <div>
                <span className="text-muted-foreground">Nama Pengguna: </span>
                <span className="font-semibold text-foreground">{resetResult.name}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Password Sementara: </span>
                <span className="font-mono font-bold text-primary select-all text-sm block mt-0.5 bg-background p-1.5 rounded border border-border">
                  {resetResult.password}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground italic">
                * Pengguna wajib mengganti password ini saat login perdana.
              </p>
            </div>
          )}

          <DialogFooter>
            <Button
              size="sm"
              className="text-xs"
              onClick={() => setResetResult(null)}
            >
              Tutup & Selesai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
