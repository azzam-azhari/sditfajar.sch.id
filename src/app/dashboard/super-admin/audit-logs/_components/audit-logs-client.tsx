'use client';

import * as React from 'react';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { ZebraDataTable, ZebraColumn } from '@/components/common/zebra-data-table';
import { useTablePagination } from '@/hooks/use-table-pagination';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Eye, History, X } from 'lucide-react';

const ALL = 'all';
const actorName = (log: AuditLogItem) => log.profiles?.name || 'Sistem / Super Admin';
const uniqueSorted = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, 'id'));

export interface AuditLogItem {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  profiles?: {
    name: string;
    role: string;
  } | null;
}

export function AuditLogsClient({ initialLogs }: { initialLogs: AuditLogItem[] }) {
  const [logs] = React.useState<AuditLogItem[]>(initialLogs);
  const [search, setSearch] = React.useState('');
  const [entity, setEntity] = React.useState(ALL);
  const [actor, setActor] = React.useState(ALL);
  const [selectedMeta, setSelectedMeta] = React.useState<AuditLogItem | null>(null);

  const entityOptions = React.useMemo(() => uniqueSorted(logs.map((l) => l.entity_type)), [logs]);
  const actorOptions = React.useMemo(() => uniqueSorted(logs.map(actorName)), [logs]);
  const hasFilter = search !== '' || entity !== ALL || actor !== ALL;
  const resetFilters = () => {
    setSearch('');
    setEntity(ALL);
    setActor(ALL);
  };

  const filtered = React.useMemo(() => {
    return logs.filter((l) => {
      if (entity !== ALL && l.entity_type !== entity) return false;
      if (actor !== ALL && actorName(l) !== actor) return false;
      const matchAction = l.action.toLowerCase().includes(search.toLowerCase());
      const matchEntity = l.entity_type.toLowerCase().includes(search.toLowerCase());
      const matchActor = l.profiles?.name?.toLowerCase().includes(search.toLowerCase());
      return matchAction || matchEntity || matchActor;
    });
  }, [logs, search, entity, actor]);

  const pagination = useTablePagination(filtered);

  const columns: ZebraColumn<AuditLogItem>[] = [
    {
      header: 'Waktu Transaksi (WIB)',
      isMono: true,
      cell: (item) => (
        <span className="text-xs text-muted-foreground font-mono">
          {new Date(item.created_at).toLocaleString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })}
        </span>
      ),
    },
    {
      header: 'Aktor Pelaksana',
      cell: (item) => (
        <div>
          <span className="font-medium text-foreground text-xs block">
            {actorName(item)}
          </span>
          <span className="text-[10px] text-muted-foreground font-mono">
            {item.profiles?.role || 'service_role'}
          </span>
        </div>
      ),
    },
    {
      header: 'Aksi Sistem',
      cell: (item) => (
        <Badge variant="outline" className="border-primary/40 text-primary font-mono text-[11px]">
          {item.action}
        </Badge>
      ),
    },
    {
      header: 'Tabel Entitas',
      cell: (item) => (
        <span className="font-mono text-xs font-semibold text-foreground">
          {item.entity_type}
        </span>
      ),
    },
    {
      header: 'Target ID',
      isMono: true,
      cell: (item) => (
        <span className="text-[11px] text-muted-foreground font-mono">
          {item.entity_id ? `${item.entity_id.slice(0, 8)}...` : '-'}
        </span>
      ),
    },
    {
      header: 'Rincian',
      align: 'right',
      cell: (item) => (
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-[11px] px-2 text-primary"
          onClick={() => setSelectedMeta(item)}
        >
          <Eye className="size-3 mr-1" />
          Lihat JSON
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Cari aksi, entitas, atau nama aktor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 text-xs h-9"
          />
        </div>

        <Select value={entity} onValueChange={setEntity}>
          <SelectTrigger className="h-9 w-full text-xs sm:w-52" aria-label="Filter tabel entitas">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL} className="text-xs">Semua tabel entitas</SelectItem>
            {entityOptions.map((name) => (
              <SelectItem key={name} value={name} className="text-xs font-mono">{name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={actor} onValueChange={setActor}>
          <SelectTrigger className="h-9 w-full text-xs sm:w-52" aria-label="Filter aktor pelaksana">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL} className="text-xs">Semua aktor pelaksana</SelectItem>
            {actorOptions.map((name) => (
              <SelectItem key={name} value={name} className="text-xs">{name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasFilter && (
          <Button variant="ghost" size="sm" className="h-9 text-xs text-muted-foreground" onClick={resetFilters}>
            <X className="size-3.5" />
            Reset
          </Button>
        )}
      </div>

      <div className="space-y-3">
        <ZebraDataTable
          data={pagination.paginatedItems}
          columns={columns}
          emptyText={hasFilter ? 'Tidak ada audit log yang cocok dengan filter.' : 'Belum ada rekam audit log sistem yang tercatat.'}
        />
        <DataTablePagination {...pagination.paginationProps} />
      </div>

      {/* Modal Detail JSON Metadata */}
      <Dialog open={!!selectedMeta} onOpenChange={() => setSelectedMeta(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold flex items-center gap-2">
              <History className="size-4 text-primary" />
              Detail Audit Log: {selectedMeta?.action}
            </DialogTitle>
            <DialogDescription className="text-xs font-mono">
              Entitas: {selectedMeta?.entity_type} • ID: {selectedMeta?.entity_id || '-'}
            </DialogDescription>
          </DialogHeader>

          {selectedMeta && (
            <div className="space-y-3 py-2 text-xs">
              <div className="rounded-lg border border-border bg-muted/40 p-3 overflow-x-auto">
                <pre className="text-[11px] font-mono text-foreground whitespace-pre-wrap">
                  {JSON.stringify(selectedMeta.metadata || {}, null, 2)}
                </pre>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button size="sm" className="text-xs" onClick={() => setSelectedMeta(null)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
