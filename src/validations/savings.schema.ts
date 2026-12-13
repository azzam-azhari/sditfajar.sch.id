import { z } from 'zod';
import { jakartaToday } from '@/lib/date';

const uuid = z.guid('Referensi data tidak valid.');

export const SAVING_MAX_AMOUNT = 10_000_000;

const fields = {
  type: z.enum(['deposit', 'withdrawal'], 'Jenis transaksi tidak valid.'),
  amount: z
    .number('Nominal wajib diisi.')
    .int('Nominal harus bilangan bulat rupiah.')
    .min(1, 'Nominal minimal Rp 1.')
    .max(SAVING_MAX_AMOUNT, 'Nominal maksimal Rp 10.000.000.'),
  saving_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.')
    .refine((value) => value <= jakartaToday(), 'Tanggal tidak boleh di masa depan.'),
  notes: z
    .string()
    .trim()
    .max(200, 'Catatan maksimal 200 karakter.')
    .nullable()
    .optional()
    .transform((value) => (value ? value : null)),
};

export const savingSchema = z.object({ student_id: uuid, classroom_id: uuid, ...fields });

/** Murid dan rombel tidak dapat diubah setelah dicatat (dijaga trigger database juga). */
export const savingUpdateSchema = z.object({ id: uuid, ...fields });

export type SavingInput = z.input<typeof savingSchema>;
export type SavingUpdateInput = z.input<typeof savingUpdateSchema>;
