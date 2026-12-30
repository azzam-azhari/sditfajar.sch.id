'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, ClipboardCheck, FileText, UserCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/dashboard/rapat/jadwal', label: 'Jadwal', icon: CalendarDays },
  { href: '/dashboard/rapat/notulen', label: 'Notulen', icon: FileText },
  { href: '/dashboard/rapat/presensi', label: 'Presensi', icon: UserCheck },
  { href: '/dashboard/rapat/follow-up', label: 'Follow Up', icon: ClipboardCheck },
] as const;

export function MeetingSubnav({ meetingId }: { meetingId?: string | null }) {
  const pathname = usePathname();
  const query = meetingId ? `?rapat=${encodeURIComponent(meetingId)}` : '';

  return (
    <nav
      aria-label="Navigasi modul Manajemen Rapat"
      className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border/80 bg-muted/40 p-1.5 print:hidden w-fit"
    >
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href === '/dashboard/rapat/jadwal' ? href : `${href}${query}`}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
              active
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:bg-background/60 hover:text-foreground'
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
