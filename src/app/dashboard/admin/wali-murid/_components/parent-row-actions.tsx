'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Edit, KeyRound, MoreHorizontal, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { deleteParentAction, resetParentPasswordAction } from '@/actions/parent.actions';
import { ParentCredentialDialog, type ParentCredential } from './parent-credential-dialog';
import { ParentFormDialog, type ParentFormValue } from './parent-form-dialog';

/** Menu aksi per wali: ubah data, reset password, hapus. */
export function ParentRowActions({ parent, childCount }: { parent: ParentFormValue; childCount: number }) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [credential, setCredential] = React.useState<ParentCredential | null>(null);

  const reset = () =>
    startTransition(async () => {
      const res = await resetParentPasswordAction(parent.id);
      if (!res.success) return void toast.error(res.error);
      toast.success(res.message);
      setCredential({ name: parent.name, login: parent.phone, password: res.data.temporaryPassword });
    });

  const remove = () =>
    startTransition(async () => {
      const res = await deleteParentAction(parent.id);
      if (!res.success) return void toast.error(res.error);
      toast.success(res.message);
      setDeleteOpen(false);
      router.refresh();
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8" aria-label={`Aksi ${parent.name}`} disabled={isPending}>
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Aksi Wali Murid</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => setEditOpen(true)}>
            <Edit className="size-3.5" /> Ubah Data
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={reset}>
            <KeyRound className="size-3.5" /> Reset Password
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
            <Trash2 className="size-3.5" /> Hapus
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ParentFormDialog open={editOpen} onOpenChange={setEditOpen} parent={parent} />
      <ParentCredentialDialog credential={credential} onClose={() => setCredential(null)} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Hapus ${parent.name}?`}
        description={
          <>
            Akun wali ini dihapus permanen
            {childCount > 0 ? `, termasuk ${childCount} tautan anak (data murid tidak ikut terhapus)` : ''}. Wali yang sudah
            punya tagihan atau pesanan tidak bisa dihapus; nonaktifkan lewat Ubah Data.
          </>
        }
        pending={isPending}
        onConfirm={remove}
      />
    </>
  );
}
