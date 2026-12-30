'use server';

import { revalidatePath } from 'next/cache';
import { dbError, invalidIdError, validationError, writeAudit } from '@/lib/actions/helpers';
import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import type { ActionResult } from '@/types/action.types';
import {
  facilitySchema,
  type FacilityCategory,
  type FacilityCondition,
  type FacilityInput,
} from '@/validations/facility.schema';

export interface FacilityRow {
  id: string;
  name: string;
  category: FacilityCategory;
  condition: FacilityCondition;
  area_m2: number | null;
  capacity: string | null;
  location: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

const FACILITY_SELECT =
  'id, name, category, condition, area_m2, capacity, location, description, created_at, updated_at';

function mapRow(row: {
  id: string;
  name: string;
  category: string;
  condition: string;
  area_m2: number | string | null;
  capacity: string | null;
  location: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}): FacilityRow {
  const parsedArea =
    row.area_m2 === null || row.area_m2 === undefined ? null : Number(row.area_m2);
  return {
    id: row.id,
    name: row.name,
    category: row.category as FacilityCategory,
    condition: row.condition as FacilityCondition,
    area_m2: parsedArea !== null && Number.isFinite(parsedArea) ? parsedArea : null,
    capacity: row.capacity,
    location: row.location,
    description: row.description,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function createFacilityAction(
  input: FacilityInput
): Promise<ActionResult<FacilityRow>> {
  await requireRole(['admin', 'super_admin']);

  const parsed = facilitySchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('school_facilities')
    .insert({
      name: parsed.data.name,
      category: parsed.data.category,
      condition: parsed.data.condition,
      area_m2: parsed.data.area_m2,
      capacity: parsed.data.capacity,
      location: parsed.data.location,
      description: parsed.data.description,
    })
    .select(FACILITY_SELECT)
    .single();

  if (error || !data) {
    return dbError(error, 'Gagal menambahkan data sarana prasarana.');
  }

  await writeAudit('create_school_facility', 'school_facilities', data.id, {
    name: data.name,
    category: data.category,
    condition: data.condition,
  });

  revalidatePath('/dashboard/admin/sarana-prasarana');

  return {
    success: true,
    data: mapRow(data),
    message: 'Data sarana prasarana berhasil ditambahkan.',
  };
}

export async function updateFacilityAction(
  id: string,
  input: FacilityInput
): Promise<ActionResult<FacilityRow>> {
  await requireRole(['admin', 'super_admin']);

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const parsed = facilitySchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('school_facilities')
    .update({
      name: parsed.data.name,
      category: parsed.data.category,
      condition: parsed.data.condition,
      area_m2: parsed.data.area_m2,
      capacity: parsed.data.capacity,
      location: parsed.data.location,
      description: parsed.data.description,
    })
    .eq('id', id)
    .select(FACILITY_SELECT)
    .maybeSingle();

  if (error) {
    return dbError(error, 'Gagal memperbarui data sarana prasarana.');
  }
  if (!data) {
    return {
      success: false,
      error: 'Data sarana prasarana tidak ditemukan.',
      code: 'NOT_FOUND',
    };
  }

  await writeAudit('update_school_facility', 'school_facilities', data.id, {
    name: data.name,
    category: data.category,
    condition: data.condition,
  });

  revalidatePath('/dashboard/admin/sarana-prasarana');

  return {
    success: true,
    data: mapRow(data),
    message: 'Data sarana prasarana berhasil diperbarui.',
  };
}

export async function deleteFacilityAction(
  id: string
): Promise<ActionResult<{ id: string }>> {
  await requireRole(['admin', 'super_admin']);

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('school_facilities')
    .delete()
    .eq('id', id)
    .select('id, name, category')
    .maybeSingle();

  if (error) {
    return dbError(error, 'Gagal menghapus data sarana prasarana.');
  }
  if (!data) {
    return {
      success: false,
      error: 'Data sarana prasarana tidak ditemukan.',
      code: 'NOT_FOUND',
    };
  }

  await writeAudit('delete_school_facility', 'school_facilities', data.id, {
    name: data.name,
    category: data.category,
  });

  revalidatePath('/dashboard/admin/sarana-prasarana');

  return {
    success: true,
    data: { id: data.id },
    message: 'Data sarana prasarana berhasil dihapus.',
  };
}
