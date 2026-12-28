'use client';

import * as React from 'react';
import { ZebraDataTable, ZebraColumn } from '@/components/common/zebra-data-table';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { Plus, Edit, Trash2, Globe, MoreHorizontal } from 'lucide-react';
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
        <div className="min-w-0 break-words">
          <span className="font-semibold text-xs text-foreground block">
            {item.title}
          </span>
          <span className="text-[11px] text-muted-foreground font-mono">
            /{item.slug}
          </span>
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
      <div className="flex justify-between items-center">
        <p className="text-xs text-muted-foreground">
          Total artikel tersimpan: <span className="font-semibold text-foreground">{posts.length}</span> berita.
        </p>
        <Button asChild size="sm" className="text-xs h-9">
          <Link href="/dashboard/berita/baru">
            <Plus className="size-3.5 mr-1.5" />
            Tulis Berita Baru
          </Link>
        </Button>
      </div>

      <ZebraDataTable data={posts} columns={columns} keyExtractor={(p) => p.id} mobileCards emptyText="Belum ada artikel berita yang dibuat." />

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
