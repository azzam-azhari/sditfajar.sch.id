-- ==============================================================================
-- 055 - URL KUSTOM TOMBOL "TONTON DI YOUTUBE" (homepage_contents)
-- Menambahkan kolom opsional youtube_watch_url agar admin & super admin dapat
-- mengustomisasi URL tombol "Tonton di YouTube" (mis. link video, playlist,
-- timestamp, atau channel resmi). Jika null, aplikasi otomatis mengarah ke
-- https://www.youtube.com/watch?v=<youtube_video_id>.
-- Aman dijalankan ulang (idempotent).
-- ==============================================================================

alter table public.homepage_contents
  add column if not exists youtube_watch_url text;

alter table public.homepage_contents
  drop constraint if exists homepage_contents_watch_url_format;

alter table public.homepage_contents
  add constraint homepage_contents_watch_url_format
  check (
    youtube_watch_url is null
    or youtube_watch_url ~* '^https?://(www\.|m\.|music\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)/'
  );

update public.homepage_contents
  set youtube_watch_url = 'https://www.youtube.com/watch?v=' || youtube_video_id
  where youtube_watch_url is null;
