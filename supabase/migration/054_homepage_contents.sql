-- ==============================================================================
-- 054 - KONTEN BERANDA (VIDEO YOUTUBE INFORMASI TERKINI)
-- Menyimpan konfigurasi video YouTube, judul, dan deskripsi bagian Informasi
-- Terkini pada beranda publik. Hanya Admin & Super Admin yang boleh mengubah.
-- Aman dijalankan ulang (idempotent).
-- ==============================================================================

create table if not exists public.homepage_contents (
  id uuid primary key default gen_random_uuid(),
  singleton_key text not null unique default 'main' check (singleton_key = 'main'),
  youtube_video_id text not null check (youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  youtube_source_url text not null,
  video_title text not null check (char_length(trim(video_title)) between 3 and 160),
  video_description text not null check (char_length(trim(video_description)) between 10 and 1000),
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_homepage_contents_updated_by
  on public.homepage_contents(updated_by);

drop trigger if exists set_homepage_contents_updated_at on public.homepage_contents;
create trigger set_homepage_contents_updated_at
  before update on public.homepage_contents
  for each row execute function public.handle_updated_at();

alter table public.homepage_contents enable row level security;

grant select on public.homepage_contents to anon, authenticated;
grant insert, update, delete on public.homepage_contents to authenticated;

drop policy if exists "Homepage contents public read" on public.homepage_contents;
create policy "Homepage contents public read"
  on public.homepage_contents for select
  to anon, authenticated
  using (true);

drop policy if exists "Homepage contents admin insert" on public.homepage_contents;
create policy "Homepage contents admin insert"
  on public.homepage_contents for insert
  to authenticated
  with check ((select public.is_admin_or_super()));

drop policy if exists "Homepage contents admin update" on public.homepage_contents;
create policy "Homepage contents admin update"
  on public.homepage_contents for update
  to authenticated
  using ((select public.is_admin_or_super()))
  with check ((select public.is_admin_or_super()));

drop policy if exists "Homepage contents admin delete" on public.homepage_contents;
create policy "Homepage contents admin delete"
  on public.homepage_contents for delete
  to authenticated
  using ((select public.is_admin_or_super()));

insert into public.homepage_contents (
  singleton_key,
  youtube_video_id,
  youtube_source_url,
  video_title,
  video_description
)
values (
  'main',
  'DZQvwymUcLw',
  'https://www.youtube-nocookie.com/embed/DZQvwymUcLw',
  'THANKS THE MEMORIES || LAST CHAPTER SIXCLASS 2026',
  $$Kenangan perpisahan murid kelas 6 angkatan 2026. Video ini merangkum perjalanan enam tahun mereka di SDIT Fajar — belajar, menghafal Al-Qur'an, dan tumbuh bersama para guru — sebelum melangkah ke jenjang berikutnya.$$
)
on conflict (singleton_key) do nothing;
