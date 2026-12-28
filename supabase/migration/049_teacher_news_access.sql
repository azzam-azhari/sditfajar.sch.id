-- ==============================================================================
-- 049 — Akses Berita Sekolah untuk Semua Role Guru
-- Membuka akses baca semua berita (termasuk draf), tulis/terbit berita baru,
-- serta edit/hapus berita milik sendiri bagi semua guru aktif.
-- Admin & super admin tetap dapat mengelola seluruh berita.
-- Aman dijalankan ulang (idempoten).
-- ==============================================================================

create index if not exists idx_news_posts_author_id on public.news_posts (author_id);

-- Hapus seluruh policy lama (baik bentuk awal 006 maupun hasil pemecahan 033)
drop policy if exists "News posts public read" on public.news_posts;
drop policy if exists "News posts authenticated read" on public.news_posts;
drop policy if exists "News posts admin write" on public.news_posts;
drop policy if exists "News posts admin write insert" on public.news_posts;
drop policy if exists "News posts admin write update" on public.news_posts;
drop policy if exists "News posts admin write delete" on public.news_posts;
drop policy if exists "News posts staff insert" on public.news_posts;
drop policy if exists "News posts staff update" on public.news_posts;
drop policy if exists "News posts staff delete" on public.news_posts;

-- 1. Baca untuk publik (anon): hanya berita terbit. Tidak memanggil is_teacher()
--    karena anon tidak punya hak EXECUTE pada is_teacher() (lihat 008 & 034).
create policy "News posts public read"
  on public.news_posts for select
  to anon
  using (status = 'published');

-- 2. Baca untuk pengguna login: semua berita bagi admin/super admin/guru;
--    murid & wali murid hanya berita terbit.
create policy "News posts authenticated read"
  on public.news_posts for select
  to authenticated
  using (
    status = 'published'
    or (select public.is_admin_or_super() or public.is_teacher())
  );

-- 3. Tambah berita: admin/super admin, atau guru sebagai penulis dirinya sendiri.
create policy "News posts staff insert"
  on public.news_posts for insert
  to authenticated
  with check (
    (select public.is_admin_or_super())
    or ((select public.is_teacher()) and author_id = (select auth.uid()))
  );

-- 4. Ubah berita: admin/super admin bebas; guru hanya artikel miliknya sendiri.
create policy "News posts staff update"
  on public.news_posts for update
  to authenticated
  using (
    (select public.is_admin_or_super())
    or ((select public.is_teacher()) and author_id = (select auth.uid()))
  )
  with check (
    (select public.is_admin_or_super())
    or ((select public.is_teacher()) and author_id = (select auth.uid()))
  );

-- 5. Hapus berita: admin/super admin bebas; guru hanya artikel miliknya sendiri.
create policy "News posts staff delete"
  on public.news_posts for delete
  to authenticated
  using (
    (select public.is_admin_or_super())
    or ((select public.is_teacher()) and author_id = (select auth.uid()))
  );
