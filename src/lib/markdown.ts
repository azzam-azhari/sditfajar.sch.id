export type MarkdownAction = 'bold' | 'italic' | 'heading' | 'quote' | 'bullet' | 'ordered' | 'link';

export interface TextEdit {
  value: string;
  start: number;
  end: number;
}

const INLINE = {
  bold: { mark: '**', placeholder: 'teks tebal' },
  italic: { mark: '*', placeholder: 'teks miring' },
};

const LINE_PREFIX = {
  heading: () => '## ',
  quote: () => '> ',
  bullet: () => '- ',
  ordered: (index: number) => `${index + 1}. `,
};

/** Menyisipkan sintaks Markdown pada rentang terpilih; hasilnya memuat rentang yang perlu diseleksi sesudahnya. */
export function applyMarkdown(value: string, start: number, end: number, action: MarkdownAction): TextEdit {
  const selected = value.slice(start, end);
  const splice = (from: number, to: number, text: string) => value.slice(0, from) + text + value.slice(to);

  if (action === 'bold' || action === 'italic') {
    const { mark, placeholder } = INLINE[action];
    // Spasi di tepi seleksi (mis. hasil klik ganda) harus di luar tanda, kalau tidak Markdown tidak mengenalinya.
    const text = selected.trim() || placeholder;
    const from = selected.trim() ? start + (selected.length - selected.trimStart().length) : start;
    const to = selected.trim() ? end - (selected.length - selected.trimEnd().length) : end;
    return {
      value: splice(from, to, mark + text + mark),
      start: from + mark.length,
      end: from + mark.length + text.length,
    };
  }

  if (action === 'link') {
    const text = selected || 'teks tautan';
    const url = 'https://';
    const urlStart = start + text.length + 3;
    return { value: splice(start, end, `[${text}](${url})`), start: urlStart, end: urlStart + url.length };
  }

  // Format baris: perluas seleksi ke awal baris pertama dan akhir baris terakhir.
  const from = start === 0 ? 0 : value.lastIndexOf('\n', start - 1) + 1;
  const lastChar = end > start && value[end - 1] === '\n' ? end - 1 : end;
  const nextBreak = value.indexOf('\n', lastChar);
  const to = nextBreak === -1 ? value.length : nextBreak;
  const block = value
    .slice(from, to)
    .split('\n')
    .map((line, i) => LINE_PREFIX[action](i) + line)
    .join('\n');
  return { value: splice(from, to, block), start: from + block.length, end: from + block.length };
}

/** Teks polos untuk deskripsi SEO dan hitungan menit baca. */
export function markdownToPlainText(source: string): string {
  return source
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^[ \t]*(?:#{1,6}|>|[-+*]|\d+[.)])[ \t]+/gm, '')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/\*([^*\n]+)\*/g, '$1');
}
