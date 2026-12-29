# Audit manajemen-sekolah — 2026-12-10

## 0. Pembaruan Audit 2026-12-29

### Ringkasan status temuan 2026-12-10
- **Selesai:** S1 (`024_auth_sync_inactive_default.sql`), S2 (`025_spmb_no_public_insert.sql`), S4 (`updatePasswordAction` + rate limit `changePasswordAction`), S5 (`isPathInFolder` + expiry 300 dtk + guard DB `submit_payment_proof`), S6 (`030_position_no_self_escalation.sql` & `position_permissions_super_admin`), S8 (`029_audit_logs_no_client_insert.sql`), S10/S11 (`z.guid()`, guard reset super admin, `/api/rekap-presensi-guru`), S13 (`src/lib/env.ts`), S14 (magic bytes di `uploadStorageFile`, `upsert: false`, limit bucket `marketplace-files` disamakan ke 10 MB), P1 (React `cache()`), P2 (proxy skip route publik), P4 (`Promise.all`), P5/P6 (pagination & cache referensi), P7/P8/P11 (index FK, initplan, split write policies), P10 (`next/dynamic` Calendar), T1 (`eslint.config.mjs`), T2 (`Database` types generik), T3 (Vitest v5), T5 (`.github/workflows/ci.yml`), T6 (0 warning lint).

### Perbaikan baru (Audit 2026-12-29)
- **Supabase (`050_security_perf_hardening.sql`, `051_revoke_public_is_admin_or_super.sql`, `052_split_marketplace_products_read.sql`):**
  - Pecah policy SELECT `admission_waves` & `marketplace_products` menjadi `anon` vs `authenticated` dan cabut `EXECUTE` dari `PUBLIC`/`anon` pada `public.is_admin_or_super()` (menutup Advisor `0028` & `0006` tanpa merusak prerender `/marketplace`).
  - Perbaiki `auth_rls_initplan` pada policy `"Student achievements read"` (menutup Advisor `0003`).
  - Larang self-approval pada trigger `enforce_teacher_attendance_correction_integrity()`.
  - Tambah validasi prefix `<invoice_id>/` dan anti-traversal pada RPC `public.submit_payment_proof()`.
  - Tambah 12 index FK prioritas (`assignments`, `grades`, `materials`, `schedules`, `teaching_assignments`, `classrooms`, `teacher_positions`, `student_savings`).
  - Samakan `file_size_limit` bucket `marketplace-files` ke `10485760` byte (10 MB).
  - Hapus 1 akun orphan di `auth.users` (`3dfecd7e-a441-4dfe-88d7-a94d3d387c51`) tanpa baris di `profiles`.
- **Aplikasi & API:**
  - `reviewAttendanceCorrectionAction` mendukung admin/super admin dan menolak self-approval non-admin.
  - `/api/import/template` memeriksa `is_active` & `must_change_password`.
  - `parseExcelRows` memeriksa magic bytes ZIP dan batas struktural (`1005` baris, `50` kolom); `validateExcelAction` & `commitCsvBatchAction` diberi rate limit `excelImport`.
  - Rate limit atomik (`hit_rate_limit`, fail-closed) dipakai di login & ganti password; upload foto profil, berita, dan prestasi diberi rate limit; `updateAchievementAction` cek kepemilikan sebelum upload.
  - `toggleUserActiveStatusAction` menyinkronkan `students.is_active` untuk role `murid`.
  - `generateTemporaryPassword()` dan NIS/password awal SPMB menggunakan CSPRNG (`crypto.randomInt`) dengan cek tabrakan NIS.
  - `src/actions/news.actions.ts` dan `src/actions/super-admin.actions.ts` memakai `dbError()` agar pesan internal DB tidak bocor.
  - `src/lib/seo/site.ts` mendukung fallback `NEXT_PUBLIC_SITE_URL` selain `NEXT_PUBLIC_APP_URL`.
  - `next.config.ts`: `allowedDevOrigins` ngrok via env `NGROK_DEV_ORIGIN`, `experimental.agentFeedback` dev-only, CSP non-dashboard diperkuat menjadi `object-src 'none'; base-uri 'self'; frame-ancestors 'none'`.
  - `npm audit fix` menutup kerentanan moderat `postcss-selector-parser` dan `semver`.
- **QA:**
  - Perluasan `tests/integration/rls-idor.test.ts` (tabungan, prestasi, pelanggaran, koreksi absen anti self-approval, `*_personal_data`, path guard `submit_payment_proof`, revoke `anon` `is_admin_or_super`).
  - Perluasan `tests/e2e/roles.ts` & `tests/e2e/access.spec.ts` (rute `/dashboard/tabungan`, `/dashboard/prestasi`, `/dashboard/pelanggaran`, `/dashboard/profil`, `/dashboard/super-admin/roles`, `/dashboard/wali-murid/tabungan`, dan `/api/import/template` → 401).

### Masih menunggu tindakan manual / fase berikutnya
- **Manual Supabase Dashboard:** Aktifkan **Leaked Password Protection** dan pastikan **"Allow new users to sign up"** tetap nonaktif.
- **Manual Vercel Dashboard:** Samakan `NEXT_PUBLIC_APP_URL` (hapus/ganti `NEXT_PUBLIC_SITE_URL`), hapus `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` yang tidak dipakai, pasang custom domain `sditfajar.sch.id`, dan pertimbangkan `GOOGLE_SITE_VERIFICATION` / Web Analytics.
- **SEO Go-Live:** Lengkapi `SCHOOL.telephone` dan `SCHOOL.sameAs` di `src/lib/seo/site.ts`.
- **Fase berikutnya (sengaja ditunda):**
  - **S7:** Persempit policy SELECT luas pada `profiles`, `teachers`, dan `class_students` (butuh penyesuaian query lintas role).
  - **Supply-chain `exceljs`:** Pantau rilis upstream untuk menutup advisori `unzipper` (`GHSA-2756-j7rr-9464`, High) dan `uuid` (Moderate).

---

## 1. Ringkasan: penyebab utama lambat
1. **Auth dihitung ulang berkali-kali per navigasi.** Proxy (`getUser` + query profil) → layout (`getUser` + profil `select('*')` + jabatan) → page `requireRole` (`getUser` 2× + profil). Tidak ada React `cache()`, jadi ≥4 panggilan Auth + 3 query profil berjalan berurutan sebelum data halaman diambil.
2. **Proxy memanggil `getUser()` di semua route**, termasuk halaman publik statis (beranda, profil, berita), padahal hasilnya tidak dipakai di sana.
3. **Waterfall `await`** di layout dashboard dan ±12 page/helper data yang sebenarnya independen.
4. **Daftar besar dimuat penuh tanpa pagination** (tagihan, siswa, users, wali murid, tahfidz, panel kepala sekolah) lalu difilter di browser.
5. **Data referensi tidak di-cache**, 45 foreign key tanpa index, dan 23 policy RLS memanggil `auth.uid()` per baris.

Bukan penyebab: region sudah sama (Vercel `sin1` ↔ Supabase `ap-southeast-1`), tidak ada fetch di client, semua route dashboard sudah tertutup `loading.tsx`/`<Suspense>`.

## 2. Tabel temuan

### Keamanan
| # | Kategori | Masalah | File:baris | Dampak | Usulan perbaikan | Effort |
|---|---|---|---|---|---|---|
| S1 | RLS/Auth | **KRITIS.** Trigger memberi role `super_admin` ke setiap user auth baru tanpa `role` di metadata. Jika sign-up Supabase aktif (default), siapa pun dengan anon key bisa `signUp` lalu jadi super admin. | `supabase/migration/009_sync_auth_users_to_profiles.sql:19-29` | Tinggi | Segera: matikan "Allow new users to sign up" di Supabase Auth. Lalu migration baru: trigger tidak lagi memberi `super_admin` default (buat profil nonaktif / tanpa profil; super admin dipromosikan manual via SQL). | S |
| S2 | RLS | Policy INSERT `to public` di pendaftaran SPMB: anon bisa insert langsung via REST dengan kolom apa pun (`status='approved'`, `admin_notes`, dll.), melewati honeypot, rate limit, dan validasi zod. Aksi server sudah memakai admin client, jadi policy ini tidak dibutuhkan. | `006_rls_policies.sql:191-200`, `:215-225`; aksi `src/actions/spmb.actions.ts:179,219` | Tinggi | Migration: drop kedua policy public insert. | S |
| S3 | Auth | Password awal lemah/tertebak: satu password bersama untuk semua wali; password murid = tempat+tanggal lahir; password staf dari `Math.random` (±900rb kemungkinan); NIS acak 4 digit. | `spmb.actions.ts:27`, `:534`, `:538-542`; `import.actions.ts:317`; `src/lib/actions/staff-user.ts:9` | Tinggi | Password sementara dari `crypto.randomInt`/`randomBytes`, tetap `must_change_password`. Butuh keputusan cara distribusi password ke wali. | M |
| S4 | Auth | `changePasswordAction` tanpa rate limit dan tanpa cek password lama. | `src/actions/auth.actions.ts:308` | Sedang | Tambah `allowRequest` + verifikasi password lama (atau gabung ke `updatePasswordAction`). | S |
| S5 | IDOR | Server men-sign path file yang tersimpan di baris yang bisa diubah user (murid ubah `file_path` submission; wali kirim `p_file_path` bebas ke RPC). `getRegistrationDocumentSignedUrlAction` men-sign `filePath` apa pun selama 3600 dtk (komentar bilang 5 menit). | `lms.actions.ts:655-658`, `payment.actions.ts:192-195`, `spmb.actions.ts:461-467`, `005_functions_triggers.sql:885-918` | Sedang | Validasi prefix path milik pemilik sebelum sign; kunci kolom `file_path` via trigger; expiry 300 dtk. | S |
| S6 | Otorisasi | Guru ber-`jabatan.kelola` bisa mengubah permission jabatan yang ia pegang sendiri → eskalasi ke permission apa pun. | `012_position_permissions.sql:174-176`, `src/actions/position.actions.ts:43-62,96-122` | Sedang | Batasi edit permission ke admin, atau larang mengubah jabatan yang dipegang diri sendiri. | S |
| S7 | RLS | Policy baca terlalu luas: semua guru membaca semua profil (email/telepon wali & murid); murid/wali membaca `teachers` (NUPTK) dan seluruh `class_students`. | `006_rls_policies.sql:389-398`, `:378-387`, `:128`, `:167` | Sedang | Persempit ke rombel yang diajar / anak sendiri. | M |
| S8 | RLS | User login mana pun bisa insert audit log palsu. | `006_rls_policies.sql:73-77` | Sedang | Insert audit hanya lewat fungsi `security definer` / service role. | S |
| S9 | Header | Halaman non-dashboard (termasuk `/login`, form SPMB) hanya punya CSP `frame-ancestors`. Dashboard sudah nonce + `strict-dynamic`. | `next.config.ts:22`, `src/lib/security/csp.ts:22-38` | Sedang | Pakai CSP nonce yang sama untuk `/login`, `/ganti-password`, `/spmb`; minimal `object-src 'none'; base-uri 'self'` untuk halaman statis. | M |
| S10 | Validasi | Beberapa aksi menerima `id` tanpa zod (RLS masih menjaga). | `academic.actions.ts:266,328,433,494,519`; `news.actions.ts:99,169`; `leave.actions.ts:150,171`; `super-admin.actions.ts:128,202`; `import.actions.ts:61,282` (ukuran CSV/rows tak dibatasi) | Rendah | `z.uuid()` + batas jumlah baris. | S |
| S11 | Otorisasi | `resetUserPasswordAction` bisa me-reset password super admin lain; rute rekap tidak cek `must_change_password`. | `super-admin.actions.ts:202`; `src/app/api/rekap-presensi-guru/route.ts:39-40` | Rendah | Samakan guard dengan `toggleUserActiveStatusAction:156`; pakai `requireUser`. | S |
| S12 | Rate limit | Limiter fail-open; limiter login count-then-insert tidak atomik; upload staf dan `changePassword` tanpa limit. Upstash tidak perlu — RPC `hit_rate_limit` sudah ada. | `src/lib/rate-limit.ts:35-38`; `auth.actions.ts:41-57` | Rendah | Login pakai `hit_rate_limit` (atomik); fail-closed untuk login. | S |
| S13 | Env | Tidak ada validasi env saat startup; `!` di client; proxy diam-diam menganggap "tidak login" jika env hilang. | `src/lib/supabase/server.ts:8-9`, `client.ts:5-6`, `auth.actions.ts:256-257`, `middleware.ts:12-14` | Rendah | `src/lib/env.ts` dengan zod (tanpa library baru). | S |
| S14 | Upload | Hanya SPMB yang cek magic bytes; `upsert: true`; `bodySizeLimit` 10mb < batas bucket marketplace 50MB. | `src/lib/supabase/storage.ts:122-151,140`; `next.config.ts:47`; `src/types/storage.types.ts:70` | Rendah | Pindahkan cek magic bytes ke `uploadStorageFile`; `upsert:false`; samakan batas. | S |
| S15 | Supabase | Advisor: leaked password protection mati; 24 fungsi `security definer` bisa dipanggil `authenticated` (sebagian besar memang helper RLS — tinjau `approve/reject_payment_proof`, `record_cash_payment`). | Supabase advisors | Rendah | Aktifkan di dashboard Auth; pastikan fungsi pembayaran cek role di dalamnya. | S |
| OK | — | `getSession()` tidak dipakai; `SUPABASE_SERVICE_ROLE_KEY` hanya di `src/lib/supabase/admin.ts:6` (`server-only`); `check:secrets` bersih; RLS aktif di 48/48 tabel. | — | — | — | — |

### Performa
| # | Kategori | Masalah | File:baris | Dampak | Usulan perbaikan | Effort |
|---|---|---|---|---|---|---|
| P1 | Auth/fetch | `getCurrentUser`/`getCurrentProfile`/`getPermissionsForProfile` tanpa React `cache()`; `requireRole`/`requireUser` memanggil `getUser` 2×; layout + page + `writeAudit` (58 pemanggil) mengulang semuanya. | `src/lib/supabase/auth-helpers.ts:9-34,36-84,90-115`; `src/app/dashboard/layout.tsx:20-22`; `src/lib/actions/helpers.ts:51` | Tinggi | Bungkus dengan `cache()` dari React; `requireRole` memakai profil yang sama; profil `select` kolom yang dipakai saja. | S |
| P2 | Proxy | `updateSession()` (`getUser`, panggilan jaringan) jalan sebelum early-return untuk route publik. | `src/proxy.ts:35,41`; `src/lib/supabase/middleware.ts:38` | Tinggi | Lewati `updateSession` untuk route publik statis; ganti `getUser()` → `getClaims()` di proxy (verifikasi JWT lokal bila project pakai asymmetric key; cek di dashboard). | S |
| P3 | Proxy | Query profil (`role, is_active, must_change_password`) + RPC `has_permission` di proxy pada setiap request dashboard, lalu diulang layout. | `src/proxy.ts:64-68,147-149` | Sedang | Jangka menengah: Custom Access Token Hook → role & flag di JWT claims, dibaca `getClaims()` tanpa query DB (butuh migration). | M |
| P4 | Waterfall | Await berurutan yang independen. | `dashboard/layout.tsx:20,22,28`; `admin/guru/page.tsx:9-10`, `admin/jabatan/page.tsx:9-10`, `admin/spmb/page.tsx:21-22` (requireRole lalu requirePermission); `src/lib/data/lms.ts:73,81,93,161,163`; `guru/perizinan/page.tsx:23,26,41`; `guru/tahfidz/page.tsx:43,56`; `jadwal/page.tsx:24,31`; `admin/wali-murid/page.tsx:38,66`; `kuitansi/[invoiceId]/page.tsx:57,66`; `src/lib/data/teacher-attendance-recap.ts:114,128,134`; `src/lib/data/spmb.ts:34,50,65`; `lms.actions.ts:601,616` | Sedang | `Promise.all`; cukup `requirePermission`; join `parents!inner`. | S |
| P5 | Pagination | Seluruh baris dimuat lalu difilter di browser. | `src/lib/data/payment.ts:116` (semua invoice) + `finance-page.tsx:11,18`; `admin/siswa/page.tsx:16`; `super-admin/users/page.tsx:12`; `admin/wali-murid/page.tsx:39,67`; `dashboard/marketplace/page.tsx:17`; `src/lib/data/tahfidz.ts:38,90,147`; `guru/_components/principal-panel.tsx:68-75`; `pengumuman/page.tsx:34` | Sedang | Pagination + filter server-side via `nuqs` + `.range()`, meniru pola `admin/spmb` dan `guru/perizinan`. Agregasi panel kepala sekolah lewat RPC/`count`. | M |
| P6 | Cache | Data jarang berubah diambil ulang tiap request. `"use cache"` baru dipakai di news & marketplace. | `src/lib/data/payment.ts:39-45`; `src/lib/data/spmb.ts:31-75` (halaman publik); `dashboard/layout.tsx:28-31` (tahun ajaran); `src/lib/data/lms.ts:59-69` (semester aktif); `admin/mapel/page.tsx:11-13`; `super-admin/settings/page.tsx:11-13`; `kuitansi/[invoiceId]/page.tsx:47` | Sedang | `"use cache"` + `cacheLife('hours')` + `cacheTag` memakai client tanpa cookie (`src/lib/supabase/public.ts`/admin), dan `updateTag` di aksi yang mengubahnya. | M |
| P7 | Index | 45 FK tanpa index (advisor). Yang dipakai query/RLS: `assignments.teacher_id`, `materials.teacher_id`, `grades(classroom_id,subject_id,semester_id)` & `grades.teacher_id`, `student_attendances.schedule_id`/`attendance_date`, `teaching_assignments.classroom_id`, `teacher_positions.position_id`, `payment_invoices.marketplace_order_id`/`created_at`, `payment_proofs.parent_id`, `marketplace_orders.student_id`, `student_registration_applications` (`parent_phone`,`father_phone`,`mother_phone`,`created_at`), `tahfidz/tahsin/tilawah_records.teacher_id`, `teacher_leave_requests.substitute_teacher_id`, `profiles.phone`, `announcements.created_by`. | `supabase/migration/003,004,006,022,023` | Sedang | Migration `024_performance_indexes.sql` (`create index if not exists`). | S |
| P8 | RLS | 23 policy memanggil `auth.uid()` per baris (`auth_rls_initplan`). | advisor; mis. `006_rls_policies.sql` grades, student_attendances, payment_*, tahfidz/tahsin/tilawah | Sedang | Migration: ganti `auth.uid()` → `(select auth.uid())`. | M |
| P9 | Query | `select('*')` yang mengembalikan baris; N+1 di login dan import CSV. | `auth-helpers.ts:25` (tiap request); `auth.actions.ts:127-134` (loop saat login); `spmb.actions.ts:497`; `admin/mapel/page.tsx:13`; `admin/tahun-ajaran/page.tsx:16,18`; `super-admin/settings/page.tsx:13`; `import.actions.ts:315-341,387` | Sedang | Kolom eksplisit; satu query `.or()`/`.in()`. | S |
| P10 | Bundle | `react-day-picker` di-import statis lewat `date-picker.tsx:9` ke 11 client component; route terberat ±1.0 MB vs dasar dashboard 864 KB. | `src/components/common/date-picker.tsx:9,160`; `src/components/ui/calendar.tsx:5` | Rendah | `next/dynamic` untuk `Calendar` di dalam Popover (dirender saat dibuka saja). | S |
| P11 | RLS | 34 tabel punya policy "admin write FOR ALL" yang tumpang tindih dengan SELECT (`multiple_permissive_policies`). | advisor | Rendah | Pecah jadi insert/update/delete. | M |
| P12 | Suspense | `PrincipalPanel`/`HomeroomPanel` berat tanpa `<Suspense>` sendiri; `child-page` await inline. | `src/app/dashboard/guru/page.tsx:164,166`; `wali-murid/_components/child-page.tsx:34` | Rendah | Bungkus masing-masing dengan `<Suspense>` + skeleton. | S |
| P13 | Client | `"use client"` di seluruh page `/login`, `/ganti-password`, `/spmb/status`; beberapa wrapper client 500–950 baris. | `(auth)/login/page.tsx`, `(auth)/ganti-password/page.tsx`, `(public)/spmb/status/page.tsx` | Rendah | Pisahkan form saja jadi client island. | S |

### Tooling
| # | Kategori | Masalah | File:baris | Dampak | Usulan perbaikan | Effort |
|---|---|---|---|---|---|---|
| T1 | Lint | `npm run lint` GAGAL: 9.423 problem (1.521 error) — hampir semua dari salinan worktree di `.claude/worktrees/**`. `src` sendiri: 0 error, 5 warning. | `eslint.config.mjs` (globalIgnores hanya `.next/out/build`) | Tinggi (gate rusak) | Tambah `.claude/**`, `.gstack/**`, `graphify-out/**`, `src/graphify-out/**`, `.next-verify/**`. | S |
| T2 | Tipe | `src/types/database.types.ts` ditulis tangan dan tidak di-import di mana pun; tidak ada generic `Database` di 5 client Supabase; 58 `as unknown as`. Tidak ada script generate. | `src/lib/supabase/server.ts:7`, `client.ts:4`, `middleware.ts:16`, `admin.ts:12`, `public.ts` | Sedang | Script `gen:types` (`npx supabase gen types typescript --project-id … > src/types/database.types.ts`) + `createServerClient<Database>`; kurangi cast bertahap. | M |
| T3 | Audit | 3 critical: `tinypool` via `vitest@3` (dev-only). 2 high: `unzipper` via `exceljs` (exceljs hanya menulis xlsx di route handler, tidak membaca zip upload → eksploitabilitas rendah; belum ada versi perbaikan). 19 moderate. | `package.json` | Sedang | Upgrade vitest ke versi yang memperbaiki tinypool; pantau exceljs. | S |
| T4 | Dead code | `data-table.tsx` (contoh shadcn) tidak di-import; ia satu-satunya pemakai `@dnd-kit/*`, `@tanstack/react-table`, `recharts` (via `ui/chart.tsx`), `vaul` (via `ui/drawer.tsx`). Juga `chart-area-interactive.tsx`, `dashboard/data.json`, folder `src/graphify-out`. | `src/components/data-table.tsx:14-41`, `src/components/ui/chart.tsx:5-6`, `src/components/ui/drawer.tsx:5` | Rendah | Hapus file + dependensi. (Tidak masuk bundle karena tree-shaking, tapi menambah install/audit surface.) | S |
| T5 | CI | Tidak ada `.github/workflows`; typecheck/lint/test/build tidak dijalankan otomatis. | — | Rendah | Workflow GitHub Actions sederhana. | S |
| T6 | Lint | 5 warning di `src`. | `spmb-verification-client.tsx:48,169,711`; `spmb.actions.ts:12`; `registration-form-client.tsx:171` | Rendah | Hapus import/variabel tak terpakai. | S |
| OK | — | `cn` **benar**: paket resmi `shadcn-ui/cn` ("drop-in clsx + tailwind-merge"). `@tailwindcss/turbopack` **valid**: loader resmi Tailwind v4.3.3 via `turbopack.rules`; `postcss.config` tidak diperlukan. | `src/lib/utils.ts:1`, `next.config.ts:60-66` | — | Biarkan. | — |

### Hasil ukur (build 2026-12-10)
- typecheck ✅ · test ✅ 99/99 · build ✅ · check:secrets ✅ · lint ❌ (T1) · audit ❌ (T3)
- Route: **17 static (○), 6 partial prerender (◐), 50 dynamic (ƒ)**. Semua route dashboard dynamic (wajar, per-user; layout memakai `connection()`).
- First Load JS (tanpa kompresi, dari `diagnostics/route-bundle-stats.json`): framework dasar 523 KB · halaman publik ±702 KB · `/login` 589 KB · dasar dashboard 864 KB · terberat: `/dashboard/admin/tagihan` 1.008 KB, `/dashboard/guru/keuangan` 1.006 KB, `/dashboard/guru/tahfidz` 1.003 KB, `/spmb` 990 KB, `/dashboard/guru/perizinan` 987 KB.
- Region: Vercel `sin1`, Supabase `ap-southeast-1` — sudah satu region.

## 3. Library
**Hapus**
- `@dnd-kit/core`, `@dnd-kit/modifiers`, `@dnd-kit/sortable`, `@dnd-kit/utilities` — hanya dipakai `data-table.tsx` yang mati.
- `@tanstack/react-table` — sama; tabel aktif memakai `ZebraDataTable`.
- `recharts` — hanya lewat `ui/chart.tsx` yang mati.
- `vaul` — hanya lewat `ui/drawer.tsx` yang dipakai file mati.

**Ganti / upgrade**
- `vitest` 3 → versi yang memperbaiki `tinypool` (critical, dev-only).

**Pertahankan**
- `cn`, `@tailwindcss/turbopack` — keduanya resmi dan benar (lihat OK di T).
- `exceljs` — hanya di route handler server; pantau advisori `unzipper`.
- `nuqs` — sudah dipakai untuk pagination/filter; cukup untuk state URL.

**Tambah (opsional, kecil)**
- `@vercel/speed-insights` — data Web Vitals pengguna nyata untuk membuktikan perbaikan performa.
- `supabase` CLI (devDependency) — hanya untuk `gen:types`.

**Tidak perlu untuk project ini**
- `@tanstack/react-query` — data diambil di Server Component, mutasi lewat Server Action + `router.refresh()`; tidak ada fetch client.
- Redux/RTK Query, Zustand — tidak ada state global selain tema & URL (nuqs).
- `next-safe-action` — pola `zod` + `requireRole` di aksi sudah konsisten; cukup lengkapi S10.
- `@t3-oss/env-nextjs` — `zod` sudah ada; satu file `env.ts` cukup.
- `@upstash/ratelimit` — RPC `hit_rate_limit` di Postgres sudah ada.
- `@next/bundle-analyzer` — Next 16 sudah menulis `diagnostics/route-bundle-stats.json`.
- Sentry — Vercel runtime logs cukup untuk skala sekolah; tinjau ulang bila error sulit dilacak.
- Playwright — berguna nanti untuk smoke test login per role; bukan prioritas.
- `@testing-library/react` — belum ada logika komponen yang kritis untuk diuji.
- Prettier, husky + lint-staged — opsional; CI (T5) lebih penting.

## 4. Rencana perbaikan (quick win dulu)
0. **Darurat (oleh Anda, sekarang):** cek Supabase → Authentication → Sign In / Providers → matikan "Allow new users to sign up"; aktifkan leaked password protection.
1. T1 — perbaiki ignore ESLint (agar gate lint bisa dipakai).
2. S1 — migration trigger 009 tanpa default `super_admin`.
3. S2 — migration drop policy public insert SPMB.
4. P1 — React `cache()` di auth helpers + `requireRole` tanpa `getUser` ganda + kolom profil eksplisit.
5. P2 — proxy: lewati `updateSession` untuk route publik; `getClaims()`.
6. P4 — `Promise.all` untuk waterfall.
7. P9 — hapus `select('*')`, N+1 login & import.
8. P7 + P8 — migration index + `(select auth.uid())`.
9. S4, S5, S6, S8, S10, S11 — perbaikan keamanan aplikasi kecil.
10. P6 — `"use cache"` untuk data referensi.
11. P10, P12, T4, T6 — dynamic Calendar, Suspense panel, hapus dead code & dependensi.
12. T3 — upgrade vitest.
13. P5 — pagination server-side per halaman (satu halaman per commit).
14. T2 — generate tipe Supabase.
15. Butuh keputusan Anda: S3 (distribusi password awal), S7 (cakupan baca guru), S9 (CSP halaman publik), P3 (custom claims), P11, S12–S14, T5.

