'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getPermissionsForProfile, requireRole } from '@/lib/supabase/auth-helpers';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import { dbError, revalidateDashboards, validationError } from '@/lib/actions/helpers';
import { MARKETPLACE_CACHE_TAG } from '@/lib/data/marketplace';
import type { ActionResult } from '@/types/action.types';
import {
  createCooperativeSaleSchema,
  voidCooperativeSaleSchema,
  type CreateCooperativeSaleInput,
  type VoidCooperativeSaleInput,
} from '@/validations/cooperative.schema';

async function requireCooperativeCashier() {
  const { user, profile } = await requireRole(['super_admin', 'admin', 'guru']);
  if (profile.role === 'guru') {
    const permissions = await getPermissionsForProfile(user.id, profile.role);
    if (!permissions.includes('keuangan.verifikasi')) {
      throw new Error('Anda tidak memiliki izin mengelola transaksi Koperasi Sekolah.');
    }
  }
  return { user, profile };
}

function revalidateCooperative() {
  revalidateDashboards();
  revalidatePath('/dashboard/koperasi/stok');
  revalidatePath('/dashboard/koperasi/penjualan');
  revalidatePath('/dashboard/koperasi/laporan');
  revalidatePath('/marketplace');
  revalidateTag(MARKETPLACE_CACHE_TAG, 'max');
}

export interface CreateSaleResult {
  id: string;
  sale_number: string;
  total_amount: number;
  change_amount: number;
}

export async function createCooperativeSaleAction(
  input: CreateCooperativeSaleInput
): Promise<ActionResult<CreateSaleResult>> {
  let actorId: string;
  try {
    const { user } = await requireCooperativeCashier();
    actorId = user.id;
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Akses ditolak.',
      code: 'FORBIDDEN',
    };
  }

  if (!(await allowRequest('cooperativeWrite', actorId))) {
    return rateLimitedError('Terlalu banyak transaksi dalam waktu singkat. Coba lagi sebentar.');
  }

  const parsed = createCooperativeSaleSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('create_cooperative_sale', {
    p_items: parsed.data.items,
    p_payment_method: parsed.data.payment_method,
    p_amount_paid: parsed.data.amount_paid,
    p_buyer_type: parsed.data.buyer_type,
    p_buyer_name: parsed.data.buyer_name ?? undefined,
    p_student_id: parsed.data.student_id ?? undefined,
    p_teacher_id: parsed.data.teacher_id ?? undefined,
    p_discount_amount: parsed.data.discount_amount,
    p_notes: parsed.data.notes ?? undefined,
  });

  if (error || !data) {
    return dbError(error, 'Gagal menyimpan transaksi penjualan koperasi.');
  }

  const payload = data as unknown as CreateSaleResult;
  revalidateCooperative();
  return {
    success: true,
    data: {
      id: payload.id,
      sale_number: payload.sale_number,
      total_amount: Number(payload.total_amount),
      change_amount: Number(payload.change_amount),
    },
    message: `Transaksi ${payload.sale_number} berhasil disimpan.`,
  };
}

export async function voidCooperativeSaleAction(
  input: VoidCooperativeSaleInput
): Promise<ActionResult<void>> {
  let actorId: string;
  try {
    const { user } = await requireCooperativeCashier();
    actorId = user.id;
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Akses ditolak.',
      code: 'FORBIDDEN',
    };
  }

  if (!(await allowRequest('cooperativeWrite', actorId))) {
    return rateLimitedError('Terlalu banyak permintaan dalam waktu singkat.');
  }

  const parsed = voidCooperativeSaleSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('void_cooperative_sale', {
    p_sale_id: parsed.data.sale_id,
    p_reason: parsed.data.reason ?? undefined,
  });

  if (error) {
    return dbError(error, 'Gagal membatalkan transaksi.');
  }

  revalidateCooperative();
  return {
    success: true,
    data: undefined,
    message: 'Transaksi dibatalkan dan stok barang fisik telah dikembalikan.',
  };
}
