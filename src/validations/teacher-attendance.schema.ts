import { z } from 'zod';

export const attendanceLocationSettingsSchema = z.object({
  attendance_location_name: z
    .string()
    .trim()
    .min(2, 'Nama lokasi sekolah minimal 2 karakter.')
    .max(120, 'Nama lokasi sekolah maksimal 120 karakter.'),
  attendance_latitude: z.coerce
    .number()
    .finite('Latitude tidak valid.')
    .min(-90, 'Latitude harus antara -90 dan 90.')
    .max(90, 'Latitude harus antara -90 dan 90.'),
  attendance_longitude: z.coerce
    .number()
    .finite('Longitude tidak valid.')
    .min(-180, 'Longitude harus antara -180 dan 180.')
    .max(180, 'Longitude harus antara -180 dan 180.'),
  attendance_radius_meters: z.coerce
    .number()
    .int('Radius harus bilangan bulat.')
    .min(15, 'Radius minimal 15 meter.')
    .max(2000, 'Radius maksimal 2000 meter.'),
  attendance_photo_retention_days: z.coerce
    .number()
    .int('Retensi foto harus bilangan bulat.')
    .min(30, 'Retensi foto minimal 30 hari.')
    .max(365, 'Retensi foto maksimal 365 hari.')
    .default(60),
});

export const teacherAttendanceProofSchema = z.object({
  session: z.enum(['check_in', 'check_out'], 'Sesi presensi tidak valid.'),
  latitude: z.coerce
    .number()
    .finite('Latitude lokasi tidak valid.')
    .min(-90, 'Latitude harus antara -90 dan 90.')
    .max(90, 'Latitude harus antara -90 dan 90.'),
  longitude: z.coerce
    .number()
    .finite('Longitude lokasi tidak valid.')
    .min(-180, 'Longitude harus antara -180 dan 180.')
    .max(180, 'Longitude harus antara -180 dan 180.'),
  accuracy: z
    .preprocess(
      (val) => (val === '' || val === null || val === undefined ? null : Number(val)),
      z
        .number()
        .finite('Akurasi GPS tidak valid.')
        .min(0, 'Akurasi GPS tidak boleh negatif.')
        .max(5000, 'Akurasi GPS melebihi batas wajar.')
        .nullable()
    )
    .optional(),
  note: z
    .string()
    .trim()
    .max(200, 'Catatan maksimal 200 karakter.')
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export type AttendanceLocationSettingsInput = z.input<typeof attendanceLocationSettingsSchema>;
export type TeacherAttendanceProofInput = z.input<typeof teacherAttendanceProofSchema>;
