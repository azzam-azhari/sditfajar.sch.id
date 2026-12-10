-- ==============================================================================
-- 024 - AKUN AUTH BARU TIDAK LAGI OTOMATIS AKTIF SEBAGAI SUPER ADMIN
-- Sebelumnya (009) setiap user auth baru tanpa user_metadata.role langsung mendapat
-- profil super_admin AKTIF. Bila "Allow new users to sign up" menyala, siapa pun
-- dengan anon key bisa auth.signUp() lalu masuk sebagai super admin.
--
-- Sekarang profil tetap dibuat sebagai super_admin, tetapi NONAKTIF. Proxy menolak
-- akun nonaktif (signOut + /login?error=inactive). Setelah membuat akun lewat
-- Dashboard -> Authentication -> Add user, aktifkan secara sadar di SQL Editor:
--
--   update public.profiles set is_active = true
--   where id = (select id from auth.users where email = 'admin-baru@sditfajar.sch.id');
--
-- Akun buatan aplikasi (membawa user_metadata.role) tetap dilewati seperti di 009.
-- Data lama tidak diubah. Aman dijalankan ulang (idempotent).
-- Rollback: jalankan ulang 009_sync_auth_users_to_profiles.sql (bagian fungsi saja).
-- Butuh: 009_sync_auth_users_to_profiles.sql.
-- ==============================================================================

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Dibuat oleh aplikasi: profil diisi oleh Server Action / import_csv_batch.
  if coalesce(new.raw_user_meta_data, '{}'::jsonb) ? 'role' then
    return new;
  end if;

  insert into public.profiles (id, name, email, login_identifier, role, phone, is_active, must_change_password)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), split_part(coalesce(new.email, new.phone, 'Super Admin'), '@', 1)),
    new.email,
    lower(coalesce(new.email, public.normalize_phone(nullif(new.phone, '')), new.id::text)),
    'super_admin',
    public.normalize_phone(nullif(new.phone, '')),
    false, -- nonaktif sampai diaktifkan manual (lihat kepala file)
    false
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
