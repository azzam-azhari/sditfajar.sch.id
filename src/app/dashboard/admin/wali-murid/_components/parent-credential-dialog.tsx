'use client';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export interface ParentCredential {
  name: string;
  login: string;
  password: string;
}

/** Kredensial wali setelah akun dibuat / direset; kata sandi hanya tampil sekali. */
export function ParentCredentialDialog({
  credential,
  onClose,
}: {
  credential: ParentCredential | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={credential !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">Kredensial Wali Murid</DialogTitle>
          <DialogDescription className="text-xs">
            Catat sekarang; password hanya tampil sekali. Wali wajib menggantinya saat login pertama.
          </DialogDescription>
        </DialogHeader>
        {credential && (
          <dl className="space-y-2 rounded-md border border-border bg-muted/40 p-3 text-xs">
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Nama</dt><dd className="font-medium">{credential.name}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Login (No. HP)</dt><dd className="font-mono">{credential.login}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Password</dt><dd className="font-mono font-bold select-all">{credential.password}</dd></div>
          </dl>
        )}
        <DialogFooter>
          <Button size="sm" className="text-xs" onClick={onClose}>Tutup</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
