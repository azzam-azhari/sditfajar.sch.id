import { z } from 'zod';
import { normalizeYouTubeUrl, parseYouTubeVideoId } from '@/lib/youtube';

export const homepageVideoSchema = z.object({
  youtube_input: z
    .string()
    .trim()
    .min(1, 'Link atau kode embed YouTube wajib diisi.')
    .refine(
      (value) => parseYouTubeVideoId(value) !== null,
      'Masukkan link embed YouTube, kode <iframe>, atau tautan video YouTube yang valid.'
    ),
  youtube_watch_url: z
    .string()
    .trim()
    .max(500, 'URL tombol YouTube maksimal 500 karakter.')
    .optional()
    .default('')
    .refine(
      (value) => value === '' || normalizeYouTubeUrl(value) !== null,
      'URL tombol harus berupa tautan YouTube yang valid (youtube.com atau youtu.be).'
    ),
  video_title: z
    .string()
    .trim()
    .min(3, 'Judul video minimal 3 karakter.')
    .max(160, 'Judul video maksimal 160 karakter.'),
  video_description: z
    .string()
    .trim()
    .min(10, 'Deskripsi video minimal 10 karakter.')
    .max(1000, 'Deskripsi video maksimal 1000 karakter.'),
});

export type HomepageVideoInput = z.infer<typeof homepageVideoSchema>;
