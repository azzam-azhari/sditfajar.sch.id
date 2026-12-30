'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { ZebraDataTable } from '@/components/common/zebra-data-table';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { TimeSelect } from '@/components/common/time-select';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { createScheduleAction, deleteScheduleAction, updateScheduleAction } from '@/actions/lms.actions';
import { DAY_LABELS, formatTime } from '@/lib/date';
import { WeeklySchedule, type ScheduleSlot } from './weekly-schedule';

export interface ClassTeachingOption {
  teacher_id: string;
  subject_id: string;
  subjects: { name: string } | null;
  teachers: { profiles: { name: string } | null } | null;
}

export interface FacilityRoomOption {
  id: string;
  name: string;
  location: string | null;
  capacity: string | null;
  condition: string;
}

interface Props {
  classrooms: { id: string; name: string }[];
  selectedClassroomId: string;
  selectedClassroomFacilityId: string | null;
  semesterId: string;
  slots: ScheduleSlot[];
  options: ClassTeachingOption[];
  facilities: FacilityRoomOption[];
}

interface FormState {
  id: string | null;
  optionKey: string;
  day: string;
  start: string;
  end: string;
  facilityId: string;
  legacyRoom: string | null;
}

const NO_ROOM = '__none__';

const optionKey = (o: { teacher_id: string; subject_id: string }) => `${o.teacher_id}:${o.subject_id}`;

function formatFacilityOptionLabel(f: FacilityRoomOption): string {
  const details = [f.location, f.capacity].filter(Boolean).join(' · ');
  const conditionNote = f.condition === 'rusak_berat' ? ' (Rusak Berat)' : '';
  return `${f.name}${details ? ` — ${details}` : ''}${conditionNote}`;
}

export function ScheduleAdmin({
  classrooms,
  selectedClassroomId,
  selectedClassroomFacilityId,
  semesterId,
  slots,
  options,
  facilities,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = React.useTransition();
  const [open, setOpen] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<ScheduleSlot | null>(null);
  const [form, setForm] = React.useState<FormState>({
    id: null,
    optionKey: '',
    day: '1',
    start: '07:30',
    end: '08:40',
    facilityId: NO_ROOM,
    legacyRoom: null,
  });
  const pagination = useTablePagination(slots);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const openCreate = () => {
    const defaultFacilityId =
      selectedClassroomFacilityId && facilities.some((f) => f.id === selectedClassroomFacilityId)
        ? selectedClassroomFacilityId
        : NO_ROOM;
    setForm({
      id: null,
      optionKey: options[0] ? optionKey(options[0]) : '',
      day: '1',
      start: '07:30',
      end: '08:40',
      facilityId: defaultFacilityId,
      legacyRoom: null,
    });
    setOpen(true);
  };

  const openEdit = (s: ScheduleSlot) => {
    setForm({
      id: s.id,
      optionKey: optionKey(s),
      day: String(s.day_of_week),
      start: s.start_time.slice(0, 5),
      end: s.end_time.slice(0, 5),
      facilityId: s.facility_id ?? NO_ROOM,
      legacyRoom: !s.facility_id && s.room ? s.room : null,
    });
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const [teacher_id, subject_id] = form.optionKey.split(':');
    if (!teacher_id || !subject_id) {
      toast.error('Pilih mapel dan guru pengampu.');
      return;
    }
    const payload = {
      classroom_id: selectedClassroomId,
      semester_id: semesterId,
      teacher_id,
      subject_id,
      day_of_week: Number(form.day),
      start_time: form.start,
      end_time: form.end,
      facility_id: form.facilityId === NO_ROOM ? null : form.facilityId,
    };
    startTransition(async () => {
      const res = form.id ? await updateScheduleAction({ ...payload, id: form.id }) : await createScheduleAction(payload);
      if (res.success) {
        toast.success(res.message);
        setOpen(false);
        router.refresh();
      } else toast.error(res.error);
    });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    startTransition(async () => {
      const res = await deleteScheduleAction(toDelete.id);
      if (res.success) {
        toast.success(res.message);
        setToDelete(null);
        router.refresh();
      } else toast.error(res.error);
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Select value={selectedClassroomId} onValueChange={(v) => router.push(`${pathname}?kelas=${v}`)}>
          <SelectTrigger className="h-9 w-full sm:w-64 text-xs" aria-label="Pilih rombel">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {classrooms.map((c) => (
              <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button size="sm" className="h-9 text-xs" onClick={openCreate} disabled={options.length === 0}>
          <Plus className="size-3.5" /> Tambah Jadwal
        </Button>
      </div>
      {options.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Rombel ini belum memiliki penugasan mengajar pada semester aktif. Tambahkan di menu Penugasan Mengajar terlebih dahulu.
        </p>
      )}

      <WeeklySchedule slots={slots} showTeacher />

      <div className="space-y-3">
        <ZebraDataTable<ScheduleSlot>
          data={pagination.paginatedItems}
          keyExtractor={(s) => s.id}
          emptyText="Belum ada jadwal pelajaran."
          columns={[
            { header: 'Hari', cell: (s) => DAY_LABELS[s.day_of_week] },
            { header: 'Jam', isMono: true, cell: (s) => `${formatTime(s.start_time)}–${formatTime(s.end_time)}` },
            { header: 'Mapel', cell: (s) => s.subjects?.name ?? '-' },
            { header: 'Guru', cell: (s) => s.teachers?.profiles?.name ?? '-' },
            { header: 'Ruang', cell: (s) => s.room ?? '-' },
            {
              header: 'Aksi',
              align: 'right',
              cell: (s) => (
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0" aria-label="Ubah jadwal" onClick={() => openEdit(s)}>
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" aria-label="Hapus jadwal" onClick={() => setToDelete(s)}>
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ),
            },
          ]}
        />
        <DataTablePagination {...pagination.paginationProps} />
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md rounded-2xl">
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-sm">{form.id ? 'Ubah Jadwal' : 'Tambah Jadwal'}</DialogTitle>
              <DialogDescription className="text-xs">Jadwal hanya Senin–Jumat. Jam yang bentrok pada rombel, guru, atau ruang kelas yang sama ditolak.</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label className="text-xs">Mapel · Guru</Label>
              <Select value={form.optionKey} onValueChange={(v) => update('optionKey', v)}>
                <SelectTrigger className="h-9 w-full text-xs" aria-label="Mapel dan guru"><SelectValue placeholder="Pilih" /></SelectTrigger>
                <SelectContent>
                  {options.map((o) => (
                    <SelectItem key={optionKey(o)} value={optionKey(o)} className="text-xs">
                      {o.subjects?.name ?? '-'} · {o.teachers?.profiles?.name ?? '-'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Hari</Label>
              <Select value={form.day} onValueChange={(v) => update('day', v)}>
                <SelectTrigger className="h-9 w-full text-xs" aria-label="Hari"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5].map((d) => (
                    <SelectItem key={d} value={String(d)} className="text-xs">{DAY_LABELS[d]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Mulai</Label>
                <TimeSelect label="Mulai" value={form.start} onChange={(v) => update('start', v)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Selesai</Label>
                <TimeSelect label="Selesai" value={form.end} onChange={(v) => update('end', v)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-room" className="text-xs">Ruang Kelas (opsional)</Label>
              <Select value={form.facilityId} onValueChange={(v) => update('facilityId', v)}>
                <SelectTrigger id="s-room" className="h-9 w-full text-xs" aria-label="Ruang kelas">
                  <SelectValue placeholder="Pilih ruang kelas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_ROOM} className="text-xs">Tanpa ruang kelas</SelectItem>
                  {facilities.map((f) => (
                    <SelectItem key={f.id} value={f.id} className="text-xs">
                      {formatFacilityOptionLabel(f)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {facilities.length === 0 ? (
                <p className="text-[11px] text-muted-foreground">
                  Belum ada data Ruang Kelas.{' '}
                  <Link href="/dashboard/admin/sarana-prasarana" className="text-primary underline underline-offset-2">
                    Tambah Ruang Kelas di Sarana Prasarana
                  </Link>
                  .
                </p>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  Opsi diambil dari Sarana Prasarana kategori Ruang Kelas.
                </p>
              )}
              {form.legacyRoom && form.facilityId === NO_ROOM && (
                <p className="text-[11px] text-amber-700 dark:text-amber-400">
                  Ruang sebelumnya &ldquo;{form.legacyRoom}&rdquo; belum tertaut ke data Sarana Prasarana. Pilih Ruang Kelas di atas untuk menautkannya (atau biarkan kosong untuk menghapus).
                </p>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>Batal</Button>
              <Button type="submit" size="sm" disabled={isPending}>{isPending ? 'Menyimpan…' : 'Simpan Jadwal'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!toDelete} onOpenChange={(v) => !v && setToDelete(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-sm">Hapus jadwal?</DialogTitle>
            <DialogDescription className="text-xs">
              {toDelete && `${DAY_LABELS[toDelete.day_of_week]} ${formatTime(toDelete.start_time)}–${formatTime(toDelete.end_time)} · ${toDelete.subjects?.name ?? ''}`}.
              Catatan presensi murid pada jadwal ini ikut terhapus.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setToDelete(null)}>Batal</Button>
            <Button variant="destructive" size="sm" onClick={confirmDelete} disabled={isPending}>Hapus</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
