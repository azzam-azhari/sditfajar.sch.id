'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createParentAction, updateParentAction } from '@/actions/parent.actions';
import type { ParentCredential } from './parent-credential-dialog';

export interface ParentFormValue {
  id: string;
  name: string;
  phone: string;
  /** Kosong bila memakai email internal dari nomor HP. */
  email: string;
  occupation: string;
  address: string;
  is_active: boolean;
}

const EMPTY: ParentFormValue = { id: '', name: '', phone: '', email: '', occupation: '', address: '', is_active: true };

/** Tambah (parent = null) atau ubah akun wali murid. Anak ditautkan terpisah lewat "Tautkan Anak". */
export function ParentFormDialog({
  open,
  onOpenChange,
  parent,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parent: ParentFormValue | null;
  onCreated?: (credential: ParentCredential) => void;
}) {
  const editing = parent !== null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">{editing ? 'Ubah Wali Murid' : 'Tambah Wali Murid'}</DialogTitle>
          <DialogDescription className="text-xs">
            Nomor HP menjadi ID login wali. Anak ditautkan setelah akun dibuat.
          </DialogDescription>
        </DialogHeader>
        {/* Konten dilepas saat dialog tertutup, jadi isian selalu mulai dari data terbaru. */}
        <ParentForm parent={parent} onDone={() => onOpenChange(false)} onCreated={onCreated} />
      </DialogContent>
    </Dialog>
  );
}

function ParentForm({
  parent,
  onDone,
  onCreated,
}: {
  parent: ParentFormValue | null;
  onDone: () => void;
  onCreated?: (credential: ParentCredential) => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [form, setForm] = React.useState<ParentFormValue>(parent ?? EMPTY);
  const editing = parent !== null;

  const set = <K extends keyof ParentFormValue>(key: K, value: ParentFormValue[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const fields = {
        name: form.name,
        phone: form.phone,
        email: form.email || null,
        occupation: form.occupation || null,
        address: form.address || null,
      };
      if (editing) {
        const res = await updateParentAction({ ...fields, id: form.id, is_active: form.is_active });
        if (!res.success) return void toast.error(res.error);
        toast.success(res.message);
      } else {
        const res = await createParentAction(fields);
        if (!res.success) return void toast.error(res.error);
        toast.success(res.message);
        onCreated?.({ name: form.name, login: res.data.login, password: res.data.initialPassword });
      }
      onDone();
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor="parent-name" className="text-xs">Nama Lengkap</Label>
        <Input id="parent-name" required value={form.name} onChange={(e) => set('name', e.target.value)} className="h-8 text-xs" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="parent-phone" className="text-xs">No. WhatsApp / HP (ID login)</Label>
        <Input id="parent-phone" required inputMode="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} className="h-8 text-xs font-mono" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="parent-email" className="text-xs">Email (opsional)</Label>
        <Input id="parent-email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} className="h-8 text-xs" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="parent-occupation" className="text-xs">Pekerjaan (opsional)</Label>
        <Input id="parent-occupation" value={form.occupation} onChange={(e) => set('occupation', e.target.value)} className="h-8 text-xs" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="parent-address" className="text-xs">Alamat Domisili (opsional)</Label>
        <Input id="parent-address" value={form.address} onChange={(e) => set('address', e.target.value)} className="h-8 text-xs" />
      </div>
      {editing && (
        <div className="flex items-center gap-2">
          <Checkbox id="parent-active" checked={form.is_active} onCheckedChange={(v) => set('is_active', v === true)} />
          <Label htmlFor="parent-active" className="text-xs">Akun aktif</Label>
        </div>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" size="sm" className="text-xs" disabled={isPending} onClick={onDone}>
          Batal
        </Button>
        <Button type="submit" size="sm" className="text-xs" disabled={isPending}>
          {isPending ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Tambah Wali'}
        </Button>
      </DialogFooter>
    </form>
  );
}
