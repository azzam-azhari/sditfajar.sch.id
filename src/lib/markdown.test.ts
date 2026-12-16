import { describe, expect, it } from 'vitest';
import { applyMarkdown, markdownToPlainText } from './markdown';

describe('applyMarkdown', () => {
  it('membungkus seleksi dengan tebal dan miring', () => {
    expect(applyMarkdown('meraih juara satu', 7, 12, 'bold')).toEqual({ value: 'meraih **juara** satu', start: 9, end: 14 });
    expect(applyMarkdown('meraih juara satu', 7, 12, 'italic')).toEqual({ value: 'meraih *juara* satu', start: 8, end: 13 });
  });

  it('menaruh spasi tepi seleksi di luar tanda', () => {
    expect(applyMarkdown('meraih juara satu', 7, 13, 'bold').value).toBe('meraih **juara** satu');
  });

  it('memakai teks contoh bila tidak ada seleksi', () => {
    expect(applyMarkdown('', 0, 0, 'bold')).toEqual({ value: '**teks tebal**', start: 2, end: 12 });
  });

  it('menyisipkan tautan dan menyeleksi URL', () => {
    const edit = applyMarkdown('lihat jadwal', 6, 12, 'link');
    expect(edit.value).toBe('lihat [jadwal](https://)');
    expect(edit.value.slice(edit.start, edit.end)).toBe('https://');
  });

  it('memberi awalan pada seluruh baris yang tersentuh seleksi', () => {
    expect(applyMarkdown('satu\ndua\ntiga', 2, 7, 'bullet').value).toBe('- satu\n- dua\ntiga');
    expect(applyMarkdown('satu\ndua\ntiga', 0, 13, 'ordered').value).toBe('1. satu\n2. dua\n3. tiga');
    expect(applyMarkdown('satu\ndua', 6, 6, 'quote').value).toBe('satu\n> dua');
    expect(applyMarkdown('satu\ndua', 0, 5, 'heading').value).toBe('## satu\ndua');
  });
});

describe('markdownToPlainText', () => {
  it('membuang tanda Markdown', () => {
    expect(markdownToPlainText('## Judul\n\n> Murid **juara** dan *hebat*, lihat [foto](https://x.id).\n\n1. satu\n- dua')).toBe(
      'Judul\n\nMurid juara dan hebat, lihat foto.\n\nsatu\ndua'
    );
  });

  it('tidak mengubah teks biasa', () => {
    expect(markdownToPlainText('Paragraf satu.\n\nParagraf dua.')).toBe('Paragraf satu.\n\nParagraf dua.');
  });
});
