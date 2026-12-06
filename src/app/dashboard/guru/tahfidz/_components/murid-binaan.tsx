'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { BookOpenText, UserMinus, UserPlus } from 'lucide-react';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { SearchableSelect, type SearchableOption } from '@/components/common/searchable-select';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { addTahsinStudentAction, removeTahsinStudentAction } from '@/actions/tahsin.actions';

export interface BinaanRow {
  linkId: string;
  studentId: string;
  name: string;
  nis: string;
  classroom: string;
  tilawahLimit: string | null;
  tahsinLimit: string | null;
  tahfidzLimit: string | null;
}

export interface CandidateOption {
  studentId: string;
  name: string;
  nis: string;
  classroom: string;
  /** Nama pengajar tahsin lain yang sedang memegang murid ini. */
  heldBy: string | null;
}

/** Kelola murid binaan tahsin: pilih murid lintas rombel, pindahkan dari pengajar lain, atau lepas. */
export function MuridBinaan({
  rows,
  candidates,
  onOpenStudent,
}: {
  rows: BinaanRow[];
  candidates: CandidateOption[];
  onOpenStudent: (studentId: string) => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [addOpen, setAddOpen] = React.useState(false);
  const [picked, setPicked] = React.useState('');
  const [conflict, setConflict] = React.useState<{ studentId: string; teacherName: string } | null>(null);
  const [toRemove, setToRemove] = React.useState<BinaanRow | null>(null);

  const options: SearchableOption[] = React.useMemo(
    () =>
      candidates.map((c) => ({
        value: c.studentId,
        label: `${c.name} · ${c.classroom}`,
        hint: `NIS ${c.nis}${c.heldBy ? ` · dipegang ${c.heldBy}` : ''}`,
      })),
    [candidates]
  );

  const assign = (studentId: string, replace: boolean) => {
    startTransition(async () => {
      const res = await addTahsinStudentAction({ student_id: studentId, replace });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      if (res.data.status === 'conflict') {
        setConflict({ studentId, teacherName: res.data.teacherName });
        return;
      }
      toast.success(res.message);
      setConflict(null);
      setAddOpen(false);
      setPicked('');
      router.refresh();
    });
  };

  const remove = () => {
    if (!toRemove) return;
    startTransition(async () => {
      const res = await removeTahsinStudentAction(toRemove.linkId);
      if (res.success) {
        toast.success(res.message);
        setToRemove(null);
        router.refresh();
      } else toast.error(res.error);
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          Murid binaan dapat berasal dari rombel mana pun. Satu murid hanya punya satu pengajar tahsin.
        </p>
        <Button size="sm" className="h-9 text-xs" onClick={() => { setPicked(''); setAddOpen(true); }}>
          <UserPlus className="size-3.5" /> Tambah Murid
        </Button>
      </div>

      <ZebraDataTable<BinaanRow>
        data={rows}
        keyExtractor={(r) => r.linkId}
        emptyText="Belum ada murid binaan. Klik Tambah Murid untuk memilih."
        mobileCards
        columns={[
          {
            header: 'Nama',
            cardSlot: 'title',
            cell: (r) => (
              <button type="button" className="text-left font-medium hover:underline" onClick={() => onOpenStudent(r.studentId)}>
                {r.name}
                <span className="block text-[11px] font-normal text-muted-foreground">NIS {r.nis} · {r.classroom}</span>
              </button>
            ),
          },
          { header: 'Bacaan Terakhir', cell: (r) => <span className="text-xs">{r.tilawahLimit ?? '-'}</span> },
          { header: 'Batas Tahsin', cell: (r) => <span className="text-xs">{r.tahsinLimit ?? '-'}</span> },
          { header: 'Batas Tahfidz', cell: (r) => <span className="text-xs">{r.tahfidzLimit ?? '-'}</span> },
          {
            header: 'Aksi',
            align: 'right',
            cardSlot: 'footer',
            cell: (r) => (
              <div className="flex justify-end gap-1">
                <Button size="sm" className="h-8 px-3 text-xs" onClick={() => onOpenStudent(r.studentId)}>
                  <BookOpenText className="size-3.5" /> Catat
                </Button>
                <Button size="sm" variant="ghost" className="h-8 px-2 text-xs text-destructive" onClick={() => setToRemove(r)}>
                  <UserMinus className="size-3.5" /> Lepas
                </Button>
              </div>
            ),
          },
        ]}
      />

      <Dialog open={addOpen} onOpenChange={(v) => !isPending && setAddOpen(v)}>
        <DialogContent className="w-[95vw] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-sm">Tambah Murid Binaan</DialogTitle>
            <DialogDescription className="text-xs">Cari berdasarkan nama, NIS, atau rombel.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="binaan-student" className="text-xs">Murid</Label>
            <SearchableSelect
              id="binaan-student"
              options={options}
              value={picked}
              onChange={setPicked}
              placeholder="Pilih murid"
              emptyText="Murid tidak ditemukan."
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setAddOpen(false)} disabled={isPending}>Batal</Button>
            <Button type="button" size="sm" disabled={!picked || isPending} onClick={() => assign(picked, false)}>
              {isPending ? 'Menyimpan…' : 'Tambahkan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!conflict}
        onOpenChange={(v) => !v && setConflict(null)}
        title="Pindahkan murid?"
        description={conflict ? `Murid ini sedang menjadi binaan ${conflict.teacherName}. Pindahkan menjadi binaan Anda?` : undefined}
        confirmLabel="Pindahkan"
        pendingLabel="Memindahkan..."
        variant="default"
        pending={isPending}
        onConfirm={() => conflict && assign(conflict.studentId, true)}
      />

      <ConfirmDialog
        open={!!toRemove}
        onOpenChange={(v) => !v && setToRemove(null)}
        title="Lepas murid binaan?"
        description={toRemove ? `${toRemove.name} tidak lagi menjadi binaan Anda. Riwayat setoran tetap tersimpan.` : undefined}
        confirmLabel="Lepas"
        pendingLabel="Melepas..."
        pending={isPending}
        onConfirm={remove}
      />
    </div>
  );
}
