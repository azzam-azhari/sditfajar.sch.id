'use client';

import { Bold, Heading2, Italic, Link2, List, ListOrdered, Quote, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { MarkdownAction } from '@/lib/markdown';

const ACTIONS: { action: MarkdownAction; label: string; icon: LucideIcon }[] = [
  { action: 'bold', label: 'Tebal (Ctrl+B)', icon: Bold },
  { action: 'italic', label: 'Miring (Ctrl+I)', icon: Italic },
  { action: 'heading', label: 'Subjudul', icon: Heading2 },
  { action: 'quote', label: 'Kutipan', icon: Quote },
  { action: 'bullet', label: 'Daftar poin', icon: List },
  { action: 'ordered', label: 'Daftar angka', icon: ListOrdered },
  { action: 'link', label: 'Tautan', icon: Link2 },
];

export function MarkdownToolbar({ onAction }: { onAction: (action: MarkdownAction) => void }) {
  return (
    <TooltipProvider>
      <div
        role="toolbar"
        aria-label="Format penulisan"
        aria-controls="news-content"
        className="flex flex-wrap items-center gap-0.5 rounded-b-lg border border-t-0 border-input bg-muted/30 p-1"
      >
        {ACTIONS.map(({ action, label, icon: Icon }) => (
          <Tooltip key={action}>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={label} onClick={() => onAction(action)}>
                <Icon className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
}
