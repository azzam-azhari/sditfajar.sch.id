import Markdown, { type Components } from 'react-markdown';
import { cn } from '@/lib/utils';

const ALLOWED = ['p', 'strong', 'em', 'h1', 'h2', 'h3', 'blockquote', 'ul', 'ol', 'li', 'a', 'br'];

const components: Components = {
  // Judul artikel sudah menjadi h1 halaman.
  h1: 'h2',
  a: ({ href, title, children }) => (
    <a href={href} title={title} target="_blank" rel="noopener noreferrer">{children}</a>
  ),
};

/** Isi berita (Markdown terbatas), dipakai halaman publik dan pratinjau editor. HTML mentah tidak dirender. */
export function NewsContent({ content, className }: { content: string; className?: string }) {
  return (
    <div
      className={cn(
        'space-y-5 break-words text-foreground/90',
        '[&_h2]:text-[1.3em] [&_h2]:font-semibold [&_h2]:leading-snug [&_h2]:text-foreground',
        '[&_h3]:text-[1.15em] [&_h3]:font-semibold [&_h3]:leading-snug [&_h3]:text-foreground',
        '[&_blockquote]:space-y-3 [&_blockquote]:border-l-2 [&_blockquote]:border-primary [&_blockquote]:pl-4 [&_blockquote]:italic',
        '[&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-6',
        '[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4',
        '[&_strong]:font-semibold [&_strong]:text-foreground',
        className
      )}
    >
      <Markdown allowedElements={ALLOWED} unwrapDisallowed components={components}>
        {content}
      </Markdown>
    </div>
  );
}
