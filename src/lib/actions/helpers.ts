import 'server-only';
import { revalidatePath, revalidateTag, updateTag } from 'next/cache';
import type { PostgrestError } from '@supabase/supabase-js';
import { z } from 'zod';
import { requireUser } from '@/lib/supabase/auth-helpers';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Json } from '@/types/database.types';
import type { ActionError } from '@/types/action.types';

/** Helper bersama untuk Server Actions (validasi, error database, audit, revalidasi). */

const idSchema = z.guid();

/**
 * Server Action bisa dipanggil langsung dengan argumen apa pun, jadi ID dari klien dicek
 * formatnya sebelum dipakai di query. Mengembalikan ActionError bila ada yang bukan UUID.
 */
export function invalidIdError(...ids: unknown[]): ActionError | null {
  return ids.every((id) => idSchema.safeParse(id).success)
    ? null
    : { success: false, error: 'ID data tidak valid.', code: 'VALIDATION_ERROR' };
}

export function validationError(fieldErrors: Record<string, string[] | undefined>): ActionError {
  const normalized = Object.fromEntries(
    Object.entries(fieldErrors).filter((entry): entry is [string, string[]] => Boolean(entry[1]))
  );
  const first = Object.values(normalized)[0]?.[0];
  return {
    success: false,
    error: first ?? 'Data yang dimasukkan tidak valid.',
    fieldErrors: normalized,
    code: 'VALIDATION_ERROR',
  };
}

/**
 * Ubah error database menjadi pesan yang aman ditampilkan.
 * Pesan dari trigger/fungsi (RAISE EXCEPTION, kode P0001) memang ditulis untuk pengguna.
 */
export function dbError(error: PostgrestError | null, fallback: string): ActionError {
  if (error?.code === '23505') {
    return { success: false, error: 'Data yang sama sudah tercatat sebelumnya.', code: 'DUPLICATE_ENTRY' };
  }
  if (error?.code === 'P0001' && error.message) {
    return { success: false, error: error.message, code: 'VALIDATION_ERROR' };
  }
  if (error?.code === '42501') {
    return { success: false, error: 'Anda tidak memiliki akses untuk tindakan ini.', code: 'FORBIDDEN' };
  }
  if (error) console.error('[Action] Database error:', error.code, error.message);
  return { success: false, error: fallback, code: 'SERVER_ERROR' };
}

export function revalidateDashboards(): void {
  revalidatePath('/dashboard', 'layout');
}

/** Kedaluwarsakan cache tag secara aman baik dari Server Action maupun Route Handler. */
export function expireTag(tag: string): void {
  try {
    updateTag(tag);
  } catch {
    revalidateTag(tag, 'max');
  }
}

export async function writeAudit(
  action: string,
  entityType: string,
  entityId: string | null,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  const { user } = await requireUser();
  // Ditulis dengan service role: pengguna tidak bisa menulis audit_logs langsung (migration 029),
  // sehingga isi audit tidak bisa dipalsukan. actor_id selalu dari sesi, bukan dari input.
  const { error } = await createAdminClient()
    .from('audit_logs')
    .insert({ actor_id: user.id, action, entity_type: entityType, entity_id: entityId, metadata: metadata as Json });
  if (error) console.warn('[Action] Gagal menulis audit log:', error.message);
}
