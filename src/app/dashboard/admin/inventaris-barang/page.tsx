import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import type { InventoryItemRow } from '@/actions/inventory.actions';
import type { FacilityCategory } from '@/validations/facility.schema';
import type {
  InventoryCategory,
  InventoryCondition,
  InventoryFundingSource,
  InventoryUnit,
} from '@/validations/inventory.schema';
import { InventarisClient, type InventoryFacilityOption } from './_components/inventaris-client';

export const instant = false;

export default async function AdminInventarisBarangPage() {
  await requireRole(['admin', 'super_admin']);
  const supabase = await createClient();

  const [{ data: itemRows }, { data: facilityRows }, { data: school }] = await Promise.all([
    supabase
      .from('school_inventory_items')
      .select(
        'id, item_code, name, category, brand, quantity, unit, condition, acquisition_date, unit_price, funding_source, facility_id, location, description, created_at, updated_at'
      )
      .order('created_at', { ascending: false }),
    supabase
      .from('school_facilities')
      .select('id, name, category, location')
      .order('name', { ascending: true }),
    supabase
      .from('school_settings')
      .select('school_name, npsn, address, phone, email, logo_url')
      .limit(1)
      .maybeSingle(),
  ]);

  const items: InventoryItemRow[] = (itemRows ?? []).map((row) => {
    const price = Number(row.unit_price);
    return {
      ...row,
      category: row.category as InventoryCategory,
      unit: row.unit as InventoryUnit,
      condition: row.condition as InventoryCondition,
      unit_price: Number.isFinite(price) ? price : 0,
      funding_source: (row.funding_source as InventoryFundingSource | null) ?? null,
    };
  });

  const facilities: InventoryFacilityOption[] = (facilityRows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    category: row.category as FacilityCategory,
    location: row.location,
  }));

  return <InventarisClient initialItems={items} facilities={facilities} school={school} />;
}
