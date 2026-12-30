'use server';

import { revalidatePath } from 'next/cache';
import { dbError, invalidIdError, validationError, writeAudit } from '@/lib/actions/helpers';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import type { ActionResult } from '@/types/action.types';
import {
  inventorySchema,
  type InventoryCategory,
  type InventoryCondition,
  type InventoryFundingSource,
  type InventoryInput,
  type InventoryUnit,
} from '@/validations/inventory.schema';

export interface InventoryItemRow {
  id: string;
  item_code: string | null;
  name: string;
  category: InventoryCategory;
  brand: string | null;
  quantity: number;
  unit: InventoryUnit;
  condition: InventoryCondition;
  acquisition_date: string | null;
  unit_price: number;
  funding_source: InventoryFundingSource | null;
  facility_id: string | null;
  location: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

const INVENTORY_SELECT =
  'id, item_code, name, category, brand, quantity, unit, condition, acquisition_date, unit_price, funding_source, facility_id, location, description, created_at, updated_at';

function mapRow(row: {
  id: string;
  item_code: string | null;
  name: string;
  category: string;
  brand: string | null;
  quantity: number;
  unit: string;
  condition: string;
  acquisition_date: string | null;
  unit_price: number | string;
  funding_source: string | null;
  facility_id: string | null;
  location: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}): InventoryItemRow {
  const price = Number(row.unit_price);
  return {
    ...row,
    category: row.category as InventoryCategory,
    unit: row.unit as InventoryUnit,
    condition: row.condition as InventoryCondition,
    unit_price: Number.isFinite(price) ? price : 0,
    funding_source: (row.funding_source as InventoryFundingSource | null) ?? null,
  };
}

export async function createInventoryItemAction(
  input: InventoryInput
): Promise<ActionResult<InventoryItemRow>> {
  await requireRole(['admin', 'super_admin']);

  const parsed = inventorySchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('school_inventory_items')
    .insert({
      ...parsed.data,
      location: parsed.data.facility_id ? null : parsed.data.location,
    })
    .select(INVENTORY_SELECT)
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return {
        success: false,
        error: `Kode barang "${parsed.data.item_code}" sudah digunakan. Gunakan kode lain.`,
        fieldErrors: { item_code: ['Kode barang sudah digunakan.'] },
        code: 'DUPLICATE_ENTRY',
      };
    }
    return dbError(error, 'Gagal menambahkan data inventaris barang.');
  }

  await writeAudit('create_inventory_item', 'school_inventory_items', data.id, {
    item_code: data.item_code,
    name: data.name,
    quantity: data.quantity,
    facility_id: data.facility_id,
  });

  revalidatePath('/dashboard/admin/inventaris-barang');
  revalidatePath('/dashboard/admin/sarana-prasarana');

  return {
    success: true,
    data: mapRow(data),
    message: 'Data inventaris barang berhasil ditambahkan.',
  };
}

export async function updateInventoryItemAction(
  id: string,
  input: InventoryInput
): Promise<ActionResult<InventoryItemRow>> {
  await requireRole(['admin', 'super_admin']);

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const parsed = inventorySchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('school_inventory_items')
    .update({
      ...parsed.data,
      location: parsed.data.facility_id ? null : parsed.data.location,
    })
    .eq('id', id)
    .select(INVENTORY_SELECT)
    .maybeSingle();

  if (error) {
    if (error.code === '23505') {
      return {
        success: false,
        error: `Kode barang "${parsed.data.item_code}" sudah digunakan. Gunakan kode lain.`,
        fieldErrors: { item_code: ['Kode barang sudah digunakan.'] },
        code: 'DUPLICATE_ENTRY',
      };
    }
    return dbError(error, 'Gagal memperbarui data inventaris barang.');
  }
  if (!data) {
    return {
      success: false,
      error: 'Data inventaris barang tidak ditemukan.',
      code: 'NOT_FOUND',
    };
  }

  await writeAudit('update_inventory_item', 'school_inventory_items', data.id, {
    item_code: data.item_code,
    name: data.name,
    quantity: data.quantity,
    facility_id: data.facility_id,
  });

  revalidatePath('/dashboard/admin/inventaris-barang');
  revalidatePath('/dashboard/admin/sarana-prasarana');

  return {
    success: true,
    data: mapRow(data),
    message: 'Data inventaris barang berhasil diperbarui.',
  };
}

export async function deleteInventoryItemAction(
  id: string
): Promise<ActionResult<{ id: string }>> {
  await requireRole(['admin', 'super_admin']);

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('school_inventory_items')
    .delete()
    .eq('id', id)
    .select('id, item_code, name')
    .maybeSingle();

  if (error) {
    return dbError(error, 'Gagal menghapus data inventaris barang.');
  }
  if (!data) {
    return {
      success: false,
      error: 'Data inventaris barang tidak ditemukan.',
      code: 'NOT_FOUND',
    };
  }

  await writeAudit('delete_inventory_item', 'school_inventory_items', data.id, {
    item_code: data.item_code,
    name: data.name,
  });

  revalidatePath('/dashboard/admin/inventaris-barang');
  revalidatePath('/dashboard/admin/sarana-prasarana');

  return {
    success: true,
    data: { id: data.id },
    message: 'Data inventaris barang berhasil dihapus.',
  };
}
