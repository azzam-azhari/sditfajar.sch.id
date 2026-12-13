'use client';

import * as React from 'react';
import { Plus, Upload } from 'lucide-react';
import { ExcelImportDialog } from '@/components/common/excel-import-dialog';
import { Button } from '@/components/ui/button';
import { ParentCredentialDialog, type ParentCredential } from './parent-credential-dialog';
import { ParentFormDialog } from './parent-form-dialog';

/** Tombol Import + Tambah Wali di atas daftar wali murid. */
export function ParentToolbar() {
  const [formOpen, setFormOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [credential, setCredential] = React.useState<ParentCredential | null>(null);

  return (
    <>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" className="h-9 gap-1 text-xs" onClick={() => setImportOpen(true)}>
          <Upload className="size-3.5" /> Import
        </Button>
        <Button size="sm" className="h-9 gap-1 text-xs" onClick={() => setFormOpen(true)}>
          <Plus className="size-3.5" /> Tambah Wali
        </Button>
      </div>
      <ParentFormDialog open={formOpen} onOpenChange={setFormOpen} parent={null} onCreated={setCredential} />
      <ExcelImportDialog type="wali_murid" open={importOpen} onOpenChange={setImportOpen} />
      <ParentCredentialDialog credential={credential} onClose={() => setCredential(null)} />
    </>
  );
}
