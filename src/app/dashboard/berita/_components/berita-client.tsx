'use client';

import * as React from 'react';
import { DataTablePagination } from '@/components/common/data-table-pagination';
import { ZebraDataTable, ZebraColumn } from '@/components/common/zebra-data-table';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { deleteNewsAction } from '@/actions/news.actions';
import { Plus, Edit, Trash2, Globe, MoreHorizontal, Search, X, RotateCcw, ImageIcon } from 'lucide-react';
import Link from 'next/link';

export interface NewsItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  cover_url: string | null;
  cover_path: string | null;
  status: 'draft' | 'published' | 'archived';
  author_id: string;
  published_at: string | null;
  created_at: string;
  profiles?: {
    name: string;
  };
}

type StatusFilter = 'all' | 'published' | 'draft';

/**
 * Daftar dibaca langsung dari prop (tanpa salinan state): dengan cacheComponents, state halaman yang pernah
 * dibuka bertahan, sehingga salinan state akan menampilkan data lama setelah tambah/edit/hapus.
 */
export function BeritaClient({
  posts,
  currentUserId,
  canManageAll,
}: {
  posts: NewsItem[];
  currentUserId: string;
  canManageAll: boolean;
}) {
  const [isPending, startTransition] = React.useTransition();

  const [toDelete, setToDelete] = React.useState<NewsItem | null>(null);
  const [search, setSearch] = React.useState('');
  const [authorFilter, setAuthorFilter] = React.useState<string>('all');
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('all');

  const authorOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const item of posts) {
      const baseName = item.profiles?.name || 'Humas SDIT Fajar';
      const key = item.author_id || baseName;
      if (!map.has(key)) {
        const label = !canManageAll && item.author_id === currentUserId ? `${baseName} (Anda)` : baseName;
        map.set(key, label);
      }
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [posts, canManageAll, currentUserId]);

  const effectiveAuthorFilter =
    authorFilter === 'all' || authorOptions.some((a) => a.id === authorFilter) ? authorFilter : 'all';

  const filteredPosts = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((item) => {
      const authorName = item.profiles?.name || 'Humas SDIT Fajar';
      const authorKey = item.author_id || authorName;

      if (effectiveAuthorFilter !== 'all' && authorKey !== effectiveAuthorFilter) {
        return false;
      }
      if (statusFilter === 'published' && item.status !== 'published') {
        return false;
      }
      if (statusFilter === 'draft' && item.status === 'published') {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        authorName.toLowerCase().includes(q) ||
        (item.excerpt?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [posts, search, effectiveAuthorFilter, statusFilter]);

  const hasActiveFilter = Boolean(search.trim()) || effectiveAuthorFilter !== 'all' || statusFilter !== 'all';

  const pagination = useTablePagination(filteredPosts);

  const resetFilters = () => {
    setSearch('');
    setAuthorFilter('all');
    setStatusFilter('all');
    pagination.resetPage();
  };

  const canModify = (item: NewsItem) => canManageAll || item.author_id === currentUserId;

  const confirmDelete = () => {
    if (!toDelete) return;
    const id = toDelete.id;
    startTransition(async () => {
      const res = await deleteNewsAction(id);
      // deleteNewsAction me-revalidate halaman ini, jadi prop `posts` ikut terbarui.
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.error);
      }
      setToDelete(null);
    });
  };

  const columns: ZebraColumn<NewsItem>[] = [
    {
      header: 'Judul Warta Berita',
      cardSlot: 'title',
      cell: (item) => (
        <div className="flex min-w-0 items-center gap-3">
          {item.cover_url ? (
            <div className="h-10 w-16 shrink-0 overflow-hidden rounded-md border border-border/60 bg-muted/20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.cover_url}
                alt=""
                loading="lazy"
                className="size-full object-cover"
              />
            </div>
          ) : (
            <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded-md border border-dashed border-border/80 bg-muted/30 text-muted-foreground/70">
              <ImageIcon className="size-4" />
            </div>
          )}
          <div className="min-w-0 flex-1 break-words">
            <span className="font-semibold text-xs text-foreground block">
              {item.title}
            </span>
            <span className="text-[11px] text-muted-foreground font-mono">
              /{item.slug}
            </span>
          </div>
        </div>
      ),
    },
    {
      header: 'Status Tayang',
      cardSlot: 'title',
      cell: (item) => (
        item.status === 'published' ? (
          <Badge variant="outline" className="text-emerald-600 border-emerald-400 font-mono text-[11px]">
            Terbit (Publik)
          </Badge>
        ) : (
          <Badge variant="outline" className="text-muted-foreground border-border font-mono text-[11px]">
            Konsep (Draft)
          </Badge>
        )
      ),
    },
    {
      header: 'Penerbit',
      cell: (item) => (
        <span className="text-xs text-foreground font-medium">
          {item.profiles?.name || 'Humas SDIT Fajar'}
          {!canManageAll && item.author_id === currentUserId && (
            <span className="ml-1 text-[11px] font-normal text-muted-foreground">(Anda)</span>
          )}
        </span>
      ),
    },
    {
      header: 'Tanggal Terbit',
      cell: (item) => (
        <span className="text-[11px] text-muted-foreground font-mono">
          {item.published_at
            ? new Date(item.published_at).toLocaleDateString('id-ID', { dateStyle: 'medium' })
            : 'Belum Terbit'}
        </span>
      ),
    },
    {
      header: 'Aksi',
      align: 'right',
      cardSlot: 'footer',
      cell: (item) => {
        const editable = canModify(item);
        const hasActions = item.status === 'published' || editable;

        if (!hasActions) {
          return <span className="text-xs text-muted-foreground">—</span>;
        }

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 p-0 text-muted-foreground hover:text-foreground"
                aria-label={`Aksi berita ${item.title}`}
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuLabel>Aksi Berita</DropdownMenuLabel>
              {item.status === 'published' && (
                <DropdownMenuItem asChild>
                  <Link href={`/berita/${item.slug}`} target="_blank" className="cursor-pointer">
                    <Globe className="size-3.5 mr-2 text-primary" />
                    Lihat Publikasi
                  </Link>
                </DropdownMenuItem>
              )}
              {editable && (
                <>
                  {item.status === 'published' && <DropdownMenuSeparator />}
                  <DropdownMenuItem asChild className="cursor-pointer">
                    <Link href={`/dashboard/berita/${item.id}/edit`}>
                      <Edit className="size-3.5 mr-2" />
                      Edit Artikel
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={isPending}
                    onClick={() => setToDelete(item)}
                    className="cursor-pointer"
                  >
                    <Trash2 className="size-3.5 mr-2" />
                    Hapus Berita
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-1 flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
          <div className="relative flex-1 min-w-0 sm:min-w-52 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Cari judul, slug, atau penerbit..."
              aria-label="Cari artikel berita"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                pagination.resetPage();
              }}
              className="h-9 pl-8 pr-8 text-xs"
            />
            {search && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => {
                  setSearch('');
                  pagination.resetPage();
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <Select
            value={effectiveAuthorFilter}
            onValueChange={(v) => {
              setAuthorFilter(v);
              pagination.resetPage();
            }}
          >
            <SelectTrigger aria-label="Filter penerbit" className="h-9 w-full sm:w-48 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Penerbit</SelectItem>
              {authorOptions.map((author) => (
                <SelectItem key={author.id} value={author.id}>
                  {author.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v as StatusFilter);
              pagination.resetPage();
            }}
          >
            <SelectTrigger aria-label="Filter status" className="h-9 w-full sm:w-44 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              <SelectItem value="published">Terbit (Publik)</SelectItem>
              <SelectItem value="draft">Konsep (Draft)</SelectItem>
            </SelectContent>
          </Select>

          {hasActiveFilter && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground self-start sm:self-auto"
            >
              <RotateCcw className="size-3.5 mr-1" />
              Reset
            </Button>
          )}
        </div>

        <Button asChild size="sm" className="text-xs h-9 shrink-0">
          <Link href="/dashboard/berita/baru">
            <Plus className="size-3.5 mr-1.5" />
            Tulis Berita Baru
          </Link>
        </Button>
      </div>

      <div className="space-y-3">
        <ZebraDataTable
          data={pagination.paginatedItems}
          columns={columns}
          keyExtractor={(p) => p.id}
          mobileCards
          emptyText={
            hasActiveFilter
              ? 'Tidak ada artikel berita yang cocok dengan filter.'
              : 'Belum ada artikel berita yang dibuat.'
          }
        />
        <DataTablePagination {...pagination.paginationProps} />
      </div>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Hapus artikel berita?"
        description={`Artikel "${toDelete?.title ?? ''}" akan dihapus. Tindakan ini tidak dapat dibatalkan.`}
        pending={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
