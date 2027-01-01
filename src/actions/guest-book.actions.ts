'use server';

import { revalidatePath } from 'next/cache';
import { dbError, invalidIdError, validationError, writeAudit } from '@/lib/actions/helpers';
import { SCHOOL_TIME_ZONE } from '@/lib/date';
import { allowRequest, rateLimitedError } from '@/lib/rate-limit';
import { requirePermission } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import type { ActionResult } from '@/types/action.types';
import {
  checkOutGuestSchema,
  guestBookSchema,
  type GuestBookInput,
  type GuestCategory,
  type GuestIdentityType,
  type GuestStatus,
} from '@/validations/guest-book.schema';

export interface GuestBookRow {
  id: string;
  visit_date: string;
  check_in_time: string;
  check_out_time: string | null;
  visitor_name: string;
  visitor_category: GuestCategory;
  institution: string | null;
  phone: string | null;
  visitor_count: number;
  purpose: string;
  host_teacher_id: string | null;
  host_name: string;
  identity_type: GuestIdentityType | null;
  identity_note: string | null;
  status: GuestStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

const GUEST_BOOK_SELECT =
  'id, visit_date, check_in_time, check_out_time, visitor_name, visitor_category, institution, phone, visitor_count, purpose, host_teacher_id, host_name, identity_type, identity_note, status, notes, created_at, updated_at';

function normalizePgTime(value: string | null | undefined): string {
  if (!value) return '';
  return value.slice(0, 5);
}

function currentJakartaTimeHHMM(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: SCHOOL_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
}

function mapGuestBookRow(row: {
  id: string;
  visit_date: string;
  check_in_time: string;
  check_out_time: string | null;
  visitor_name: string;
  visitor_category: string;
  institution: string | null;
  phone: string | null;
  visitor_count: number;
  purpose: string;
  host_teacher_id: string | null;
  host_name: string;
  identity_type: string | null;
  identity_note: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}): GuestBookRow {
  return {
    ...row,
    check_in_time: normalizePgTime(row.check_in_time),
    check_out_time: row.check_out_time ? normalizePgTime(row.check_out_time) : null,
    visitor_category: row.visitor_category as GuestCategory,
    identity_type: (row.identity_type as GuestIdentityType | null) ?? null,
    status: row.status as GuestStatus,
  };
}

export async function createGuestBookAction(
  input: GuestBookInput
): Promise<ActionResult<GuestBookRow>> {
  const { user } = await requirePermission('buku_tamu.kelola');

  if (!(await allowRequest('guestBookWrite', user.id))) {
    return rateLimitedError(
      'Terlalu banyak pencatatan buku tamu. Silakan coba lagi beberapa saat lagi.'
    );
  }

  const parsed = guestBookSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('school_guest_books')
    .insert(parsed.data)
    .select(GUEST_BOOK_SELECT)
    .single();

  if (error || !data) {
    return dbError(error, 'Gagal mencatat kunjungan tamu.');
  }

  await writeAudit('create_guest_book', 'school_guest_books', data.id, {
    visitor_name: data.visitor_name,
    visit_date: data.visit_date,
    visitor_category: data.visitor_category,
    visitor_count: data.visitor_count,
  });

  revalidatePath('/dashboard/buku-tamu');

  return {
    success: true,
    data: mapGuestBookRow(data),
    message: 'Kunjungan tamu berhasil dicatat.',
  };
}

export async function updateGuestBookAction(
  id: string,
  input: GuestBookInput
): Promise<ActionResult<GuestBookRow>> {
  const { user } = await requirePermission('buku_tamu.kelola');

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  if (!(await allowRequest('guestBookWrite', user.id))) {
    return rateLimitedError(
      'Terlalu banyak perubahan buku tamu. Silakan coba lagi beberapa saat lagi.'
    );
  }

  const parsed = guestBookSchema.safeParse(input);
  if (!parsed.success) {
    return validationError(parsed.error.flatten().fieldErrors);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('school_guest_books')
    .update(parsed.data)
    .eq('id', id)
    .select(GUEST_BOOK_SELECT)
    .maybeSingle();

  if (error) {
    return dbError(error, 'Gagal memperbarui data kunjungan tamu.');
  }
  if (!data) {
    return { success: false, error: 'Data kunjungan tamu tidak ditemukan.', code: 'NOT_FOUND' };
  }

  await writeAudit('update_guest_book', 'school_guest_books', data.id, {
    visitor_name: data.visitor_name,
    visit_date: data.visit_date,
    status: data.status,
  });

  revalidatePath('/dashboard/buku-tamu');

  return {
    success: true,
    data: mapGuestBookRow(data),
    message: 'Data kunjungan tamu berhasil diperbarui.',
  };
}

export async function checkOutGuestBookAction(
  id: string,
  checkOutTime?: string
): Promise<ActionResult<GuestBookRow>> {
  const { user } = await requirePermission('buku_tamu.kelola');

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  if (!(await allowRequest('guestBookWrite', user.id))) {
    return rateLimitedError(
      'Terlalu banyak permintaan buku tamu. Silakan coba lagi beberapa saat lagi.'
    );
  }

  const supabase = await createClient();
  const { data: existing, error: findErr } = await supabase
    .from('school_guest_books')
    .select('id, check_in_time')
    .eq('id', id)
    .maybeSingle();

  if (findErr) {
    return dbError(findErr, 'Gagal memuat data kunjungan tamu.');
  }
  if (!existing) {
    return { success: false, error: 'Data kunjungan tamu tidak ditemukan.', code: 'NOT_FOUND' };
  }

  const checkInHHMM = normalizePgTime(existing.check_in_time);
  let resolvedTime: string;

  if (checkOutTime && checkOutTime.trim().length > 0) {
    const parsedTime = checkOutGuestSchema.safeParse({ check_out_time: checkOutTime });
    if (!parsedTime.success) {
      return validationError(parsedTime.error.flatten().fieldErrors);
    }
    if (parsedTime.data.check_out_time < checkInHHMM) {
      return {
        success: false,
        error: 'Jam keluar tidak boleh lebih awal dari jam masuk.',
        fieldErrors: { check_out_time: ['Jam keluar tidak boleh lebih awal dari jam masuk.'] },
        code: 'VALIDATION_ERROR',
      };
    }
    resolvedTime = parsedTime.data.check_out_time;
  } else {
    const nowHHMM = currentJakartaTimeHHMM();
    resolvedTime = nowHHMM >= checkInHHMM ? nowHHMM : checkInHHMM;
  }

  const { data, error } = await supabase
    .from('school_guest_books')
    .update({
      check_out_time: resolvedTime,
      status: 'completed',
    })
    .eq('id', id)
    .select(GUEST_BOOK_SELECT)
    .maybeSingle();

  if (error || !data) {
    return error
      ? dbError(error, 'Gagal menandai selesai kunjungan tamu.')
      : { success: false, error: 'Data kunjungan tamu tidak ditemukan.', code: 'NOT_FOUND' };
  }

  await writeAudit('checkout_guest_book', 'school_guest_books', data.id, {
    visitor_name: data.visitor_name,
    check_out_time: resolvedTime,
  });

  revalidatePath('/dashboard/buku-tamu');

  return {
    success: true,
    data: mapGuestBookRow(data),
    message: `Kunjungan ${data.visitor_name} ditandai selesai (${resolvedTime} WIB).`,
  };
}

export async function deleteGuestBookAction(id: string): Promise<ActionResult<{ id: string }>> {
  await requirePermission('buku_tamu.kelola');

  const idErr = invalidIdError(id);
  if (idErr) return idErr;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('school_guest_books')
    .delete()
    .eq('id', id)
    .select('id, visitor_name, visit_date')
    .maybeSingle();

  if (error) {
    return dbError(error, 'Gagal menghapus data kunjungan tamu.');
  }
  if (!data) {
    return { success: false, error: 'Data kunjungan tamu tidak ditemukan.', code: 'NOT_FOUND' };
  }

  await writeAudit('delete_guest_book', 'school_guest_books', data.id, {
    visitor_name: data.visitor_name,
    visit_date: data.visit_date,
  });

  revalidatePath('/dashboard/buku-tamu');

  return {
    success: true,
    data: { id: data.id },
    message: 'Data kunjungan tamu berhasil dihapus.',
  };
}
