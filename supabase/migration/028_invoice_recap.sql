-- ==============================================================================
-- 028 - REKAP TAGIHAN DIHITUNG DI DATABASE (PAGINATION SERVER-SIDE)
-- Halaman tagihan (admin) dan keuangan (bendahara) sebelumnya memuat SELURUH
-- tagihan beserta murid, rombel, dan bukti transfer, lalu memfilter, menjumlah,
-- dan memotong halaman di browser. Selain berat, PostgREST memotong hasil di
-- 1.000 baris sehingga ringkasan bisa salah tanpa peringatan.
--
-- invoice_recap() menerapkan filter yang sama dengan invoice-recap-utils.ts
-- (cari, status termasuk "overdue", jenis, kelas aktif, bulan / rentang jatuh
-- tempo), lalu mengembalikan:
--   total    : jumlah baris hasil filter
--   all      : jumlah seluruh tagihan yang terlihat
--   summary  : ringkasan nominal (tagihan dibatalkan tidak dihitung)
--   rows     : satu halaman baris (p_limit null = semua, untuk ekspor CSV)
--
-- SECURITY INVOKER: RLS tetap berlaku (staf keuangan melihat semua, pengguna lain
-- hanya miliknya). Hanya membaca; aman dijalankan ulang.
-- Rollback: drop function if exists public.invoice_recap(text, text, text, uuid, text, date, date, date, integer, integer);
-- ==============================================================================

create or replace function public.invoice_recap(
  p_q text,
  p_status text,
  p_type text,
  p_class_id uuid,
  p_month text,
  p_from date,
  p_to date,
  p_today date,
  p_limit integer,
  p_offset integer
)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with base as (
    select
      i.id,
      i.invoice_number,
      i.type::text as type,
      i.title,
      i.amount,
      i.due_date,
      i.status::text as status,
      i.created_at,
      i.marketplace_order_id,
      coalesce(p.name, '-') as student_name,
      coalesce(s.nis, '-') as nis,
      c.id as classroom_id,
      c.name as classroom_name
    from payment_invoices i
    left join students s on s.id = i.student_id
    left join profiles p on p.id = s.profile_id
    left join lateral (
      select cl.id, cl.name
      from class_students cs
      join classrooms cl on cl.id = cs.classroom_id
      where cs.student_id = i.student_id and cs.status = 'active' and cs.left_at is null
      order by cs.created_at desc
      limit 1
    ) c on true
  ),
  f as (
    select *
    from base b
    where
      (
        p_status = 'all'
        or (p_status = 'overdue' and b.status in ('unpaid', 'pending') and b.due_date < p_today)
        or (p_status not in ('all', 'overdue') and b.status = p_status)
      )
      and (p_type = 'all' or b.type = p_type)
      and (p_class_id is null or b.classroom_id = p_class_id)
      and (
        case
          when coalesce(p_month, '') <> '' then to_char(b.due_date, 'YYYY-MM') = p_month
          else (p_from is null or b.due_date >= p_from) and (p_to is null or b.due_date <= p_to)
        end
      )
      and (
        coalesce(p_q, '') = ''
        or strpos(lower(b.student_name), lower(p_q)) > 0
        or strpos(lower(b.nis), lower(p_q)) > 0
        or strpos(lower(coalesce(b.invoice_number, '')), lower(p_q)) > 0
        or strpos(lower(b.title), lower(p_q)) > 0
      )
  )
  select jsonb_build_object(
    'total', (select count(*) from f),
    'all', (select count(*) from payment_invoices),
    'summary', (
      select jsonb_build_object(
        'total_amount', coalesce(sum(amount) filter (where status <> 'cancelled'), 0),
        'total_count', count(*) filter (where status <> 'cancelled'),
        'paid_amount', coalesce(sum(amount) filter (where status = 'paid'), 0),
        'paid_count', count(*) filter (where status = 'paid'),
        'outstanding_amount', coalesce(sum(amount) filter (where status in ('unpaid', 'pending')), 0),
        'outstanding_count', count(*) filter (where status in ('unpaid', 'pending')),
        'overdue_amount', coalesce(sum(amount) filter (where status in ('unpaid', 'pending') and due_date < p_today), 0),
        'overdue_count', count(*) filter (where status in ('unpaid', 'pending') and due_date < p_today),
        'cancelled_count', count(*) filter (where status = 'cancelled')
      )
      from f
    ),
    'rows', coalesce(
      (
        select jsonb_agg(to_jsonb(r) order by r.created_at desc, r.id)
        from (
          select * from f
          order by created_at desc, id
          limit p_limit offset greatest(coalesce(p_offset, 0), 0)
        ) r
      ),
      '[]'::jsonb
    )
  );
$$;

revoke all on function public.invoice_recap(text, text, text, uuid, text, date, date, date, integer, integer) from public, anon;
grant execute on function public.invoice_recap(text, text, text, uuid, text, date, date, date, integer, integer) to authenticated;
