-- ==============================================================================
-- 029 - AUDIT LOG TIDAK BISA DITULIS LANGSUNG OLEH PENGGUNA
-- Policy "Audit logs insert policy" mengizinkan user login mana pun menulis baris
-- audit_logs dengan actor_id dirinya sendiri ATAU NULL, sehingga catatan audit
-- (termasuk yang tampak seperti aksi sistem) bisa dipalsukan lewat PostgREST.
--
-- Setelah migration ini audit_logs hanya ditulis oleh:
--   * writeAudit() di server (service role; actor_id selalu dari sesi), dan
--   * fungsi SECURITY DEFINER milik postgres (pembayaran, marketplace, import).
-- Keduanya tidak terkena RLS, jadi tidak butuh policy insert.
--
-- URUTAN: jalankan SETELAH kode yang memakai writeAudit() service role ter-deploy;
-- bila dijalankan lebih dulu, audit dari kode lama gagal ditulis (aksi tetap jalan).
-- Aman diulang.
-- ==============================================================================

drop policy if exists "Audit logs insert policy" on public.audit_logs;
