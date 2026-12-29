-- 051 - Cabut EXECUTE dari PUBLIC & anon pada public.is_admin_or_super()
-- (Melengkapi migrasi 050 karena default grant PostgreSQL berada pada role PUBLIC.)
revoke all on function public.is_admin_or_super() from public, anon;
grant execute on function public.is_admin_or_super() to authenticated, service_role;
