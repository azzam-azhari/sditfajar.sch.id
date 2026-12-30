import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import type { FacilityRow } from '@/actions/facility.actions';
import type { FacilityCategory, FacilityCondition } from '@/validations/facility.schema';
import { SaranaPrasaranaClient } from './_components/sarana-prasarana-client';

export const instant = false;

export default async function AdminSaranaPrasaranaPage() {
  await requireRole(['admin', 'super_admin']);
  const supabase = await createClient();

  const [
    { data: facilityRows },
    { data: school },
    { data: classroomLinks },
    { data: scheduleLinks },
    { data: inventoryLinks },
  ] = await Promise.all([
    supabase
      .from('school_facilities')
      .select(
        'id, name, category, condition, area_m2, capacity, location, description, created_at, updated_at'
      )
      .order('created_at', { ascending: false }),
    supabase
      .from('school_settings')
      .select('school_name, npsn, address, phone, email, logo_url')
      .limit(1)
      .maybeSingle(),
    supabase.from('classrooms').select('facility_id').not('facility_id', 'is', null),
    supabase.from('schedules').select('facility_id').not('facility_id', 'is', null),
    supabase.from('school_inventory_items').select('facility_id').not('facility_id', 'is', null),
  ]);

  const usageByFacilityId: Record<
    string,
    { classrooms: number; schedules: number; inventory: number }
  > = {};
  const ensureUsage = (id: string) => {
    usageByFacilityId[id] ??= { classrooms: 0, schedules: 0, inventory: 0 };
    return usageByFacilityId[id];
  };
  for (const row of classroomLinks ?? []) {
    if (row.facility_id) ensureUsage(row.facility_id).classrooms += 1;
  }
  for (const row of scheduleLinks ?? []) {
    if (row.facility_id) ensureUsage(row.facility_id).schedules += 1;
  }
  for (const row of inventoryLinks ?? []) {
    if (row.facility_id) ensureUsage(row.facility_id).inventory += 1;
  }

  const facilities: FacilityRow[] = (facilityRows ?? []).map((row) => {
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
  });

  return (
    <SaranaPrasaranaClient
      initialFacilities={facilities}
      school={school}
      usageByFacilityId={usageByFacilityId}
    />
  );
}
