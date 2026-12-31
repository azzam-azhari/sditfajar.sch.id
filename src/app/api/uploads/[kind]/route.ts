import { NextRequest, NextResponse } from 'next/server';
import { getCurrentProfile } from '@/lib/supabase/auth-helpers';
import type { ActionError, ActionResult } from '@/types/action.types';
import { uploadMyAvatarAction } from '@/actions/profile.actions';
import { updateTeacherAvatarAction } from '@/actions/teacher.actions';
import { updateStudentAvatarAction } from '@/actions/student.actions';
import { updateParentAvatarAction } from '@/actions/parent.actions';
import { updateSchoolLogoAction } from '@/actions/super-admin.actions';
import { createNewsAction, updateNewsAction } from '@/actions/news.actions';
import {
  createExtracurricularAction,
  updateExtracurricularAction,
} from '@/actions/extracurricular.actions';
import {
  createAchievementAction,
  updateAchievementAction,
} from '@/actions/student-records.actions';
import {
  createAssignmentAction,
  createMaterialAction,
  submitAssignmentAction,
  updateAssignmentAction,
  updateMaterialAction,
} from '@/actions/lms.actions';
import { createLeaveRequestAction } from '@/actions/leave.actions';
import {
  createManagementMemberAction,
  updateManagementMemberAction,
} from '@/actions/management-profile.actions';
import { createSopAction, updateSopAction } from '@/actions/sop.actions';
import { createProductAction, updateProductAction } from '@/actions/marketplace.actions';
import { submitPaymentProofAction } from '@/actions/payment.actions';
import { submitPublicRegistrationAction } from '@/actions/spmb.actions';
import { validateExcelAction } from '@/actions/import.actions';
import type { NewsPostInput } from '@/validations/news.schema';
import type { ExtracurricularInput } from '@/validations/extracurricular.schema';
import type { AchievementInput, AchievementUpdateInput } from '@/validations/student-records.schema';
import type {
  AssignmentInput,
  AssignmentUpdateInput,
  MaterialInput,
  MaterialUpdateInput,
  SubmissionInput,
} from '@/validations/lms.schema';
import type { LeaveRequestInput } from '@/validations/leave.schema';
import type { ManagementMemberInput } from '@/validations/management-profile.schema';
import type { SopInput } from '@/validations/sop.schema';
import type { ProductInput, ProductUpdateInput } from '@/validations/fase6.schema';
import type { PaymentProofInput } from '@/validations/payment.schema';

const UPLOAD_KINDS = [
  'my-avatar',
  'teacher-avatar',
  'student-avatar',
  'parent-avatar',
  'school-logo',
  'news',
  'extracurricular',
  'achievement',
  'lms-material',
  'lms-assignment',
  'lms-submission',
  'leave-request',
  'management-member',
  'sop',
  'marketplace-product',
  'payment-proof',
  'spmb-registration',
  'excel-import',
] as const;

type UploadKind = (typeof UPLOAD_KINDS)[number];

const PUBLIC_KINDS = new Set<UploadKind>(['spmb-registration']);

const MAX_BYTES_BY_KIND: Partial<Record<UploadKind, number>> = {
  'marketplace-product': 17 * 1024 * 1024, // cover (5 MB) + digital (10 MB) + multipart overhead
  'lms-material': 12 * 1024 * 1024,
  'lms-assignment': 12 * 1024 * 1024,
  'lms-submission': 12 * 1024 * 1024,
  sop: 12 * 1024 * 1024,
};

const DEFAULT_MAX_BYTES = 7 * 1024 * 1024;

function isUploadKind(value: string): value is UploadKind {
  return (UPLOAD_KINDS as readonly string[]).includes(value);
}

function statusForErrorCode(code?: ActionError['code']): number {
  switch (code) {
    case 'UNAUTHORIZED':
      return 401;
    case 'FORBIDDEN':
    case 'ACCOUNT_INACTIVE':
      return 403;
    case 'NOT_FOUND':
      return 404;
    case 'DUPLICATE_ENTRY':
      return 409;
    case 'RATE_LIMITED':
      return 429;
    case 'VALIDATION_ERROR':
      return 400;
    default:
      return 500;
  }
}

function jsonResponse<T>(result: ActionResult<T>, status?: number): NextResponse {
  const httpStatus = status ?? (result.success ? 200 : statusForErrorCode(result.code));
  return NextResponse.json(result, {
    status: httpStatus,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function isSameOrigin(request: NextRequest): boolean {
  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite === 'cross-site') return false;

  const expectedHost =
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    request.headers.get('host') ||
    request.nextUrl.host;

  const origin = request.headers.get('origin');
  if (origin) {
    try {
      return new URL(origin).host === expectedHost;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get('referer');
  if (referer) {
    try {
      return new URL(referer).host === expectedHost;
    } catch {
      return false;
    }
  }

  return secFetchSite === 'same-origin';
}

function isNextRedirect(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'digest' in err &&
    typeof (err as { digest?: unknown }).digest === 'string' &&
    (err as { digest: string }).digest.startsWith('NEXT_REDIRECT')
  );
}

function getFile(formData: FormData, key: string): File | null {
  const entry = formData.get(key);
  return entry instanceof File && entry.size > 0 ? entry : null;
}

class PayloadParseError extends Error {
  constructor(message = 'Data formulir tidak valid.') {
    super(message);
    this.name = 'PayloadParseError';
  }
}

function parsePayload<T>(formData: FormData): T {
  const raw = formData.get('payload');
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new PayloadParseError('Data formulir tidak ditemukan.');
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new PayloadParseError('Format data formulir tidak valid.');
  }
}

async function dispatchUpload(kind: UploadKind, formData: FormData): Promise<ActionResult<unknown>> {
  switch (kind) {
    case 'my-avatar':
      return uploadMyAvatarAction(formData);

    case 'teacher-avatar':
      return updateTeacherAvatarAction(String(formData.get('teacherId') ?? ''), getFile(formData, 'file'));

    case 'student-avatar':
      return updateStudentAvatarAction(String(formData.get('studentId') ?? ''), getFile(formData, 'file'));

    case 'parent-avatar':
      return updateParentAvatarAction(String(formData.get('parentId') ?? ''), getFile(formData, 'file'));

    case 'school-logo':
      return updateSchoolLogoAction(getFile(formData, 'file'));

    case 'news': {
      const payload = parsePayload<{ id?: string; values: NewsPostInput; removeCover?: boolean }>(formData);
      const file = getFile(formData, 'file');
      return payload.id
        ? updateNewsAction(payload.id, payload.values, { file, remove: Boolean(payload.removeCover) })
        : createNewsAction(payload.values, file);
    }

    case 'extracurricular': {
      const payload = parsePayload<{ id?: string; values: ExtracurricularInput; removeCover?: boolean }>(formData);
      const file = getFile(formData, 'file');
      return payload.id
        ? updateExtracurricularAction(payload.id, payload.values, file, Boolean(payload.removeCover))
        : createExtracurricularAction(payload.values, file);
    }

    case 'achievement': {
      const payload = parsePayload<
        | { mode: 'create'; values: AchievementInput }
        | { mode: 'update'; values: AchievementUpdateInput; removePhoto?: boolean }
      >(formData);
      const file = getFile(formData, 'file');
      return payload.mode === 'update'
        ? updateAchievementAction(payload.values, file, Boolean(payload.removePhoto))
        : createAchievementAction(payload.values, file);
    }

    case 'lms-material': {
      const payload = parsePayload<
        | { mode: 'create'; values: MaterialInput }
        | { mode: 'update'; values: MaterialUpdateInput }
      >(formData);
      const file = getFile(formData, 'file');
      return payload.mode === 'update'
        ? updateMaterialAction(payload.values, file)
        : createMaterialAction(payload.values, file);
    }

    case 'lms-assignment': {
      const payload = parsePayload<
        | { mode: 'create'; values: AssignmentInput }
        | { mode: 'update'; values: AssignmentUpdateInput }
      >(formData);
      const file = getFile(formData, 'file');
      return payload.mode === 'update'
        ? updateAssignmentAction(payload.values, file)
        : createAssignmentAction(payload.values, file);
    }

    case 'lms-submission': {
      const payload = parsePayload<SubmissionInput>(formData);
      return submitAssignmentAction(payload, getFile(formData, 'file'));
    }

    case 'leave-request': {
      const payload = parsePayload<LeaveRequestInput>(formData);
      return createLeaveRequestAction(payload, getFile(formData, 'file'));
    }

    case 'management-member': {
      const payload = parsePayload<{
        id?: string;
        values: ManagementMemberInput;
        removePhoto?: boolean;
      }>(formData);
      const file = getFile(formData, 'file');
      return payload.id
        ? updateManagementMemberAction(payload.id, payload.values, {
            file,
            removePhoto: Boolean(payload.removePhoto),
          })
        : createManagementMemberAction(payload.values, file);
    }

    case 'sop': {
      const payload = parsePayload<{ id?: string; values: SopInput; removeAttachment?: boolean }>(formData);
      const file = getFile(formData, 'file');
      return payload.id
        ? updateSopAction(payload.id, payload.values, file, Boolean(payload.removeAttachment))
        : createSopAction(payload.values, file);
    }

    case 'marketplace-product': {
      const payload = parsePayload<
        | { mode: 'create'; values: ProductInput }
        | { mode: 'update'; values: ProductUpdateInput }
      >(formData);
      const cover = getFile(formData, 'cover');
      const digital = getFile(formData, 'digital');
      return payload.mode === 'update'
        ? updateProductAction(payload.values, cover, digital)
        : createProductAction(payload.values, cover, digital);
    }

    case 'payment-proof': {
      const payload = parsePayload<PaymentProofInput>(formData);
      return submitPaymentProofAction(payload, getFile(formData, 'file'));
    }

    case 'spmb-registration':
      return submitPublicRegistrationAction(formData);

    case 'excel-import': {
      const type = String(formData.get('type') ?? '') as 'siswa' | 'guru' | 'wali_murid';
      return validateExcelAction(type, formData);
    }
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ kind: string }> }
): Promise<NextResponse> {
  if (!isSameOrigin(request)) {
    return jsonResponse(
      { success: false, error: 'Permintaan lintas domain ditolak.', code: 'FORBIDDEN' },
      403
    );
  }

  const { kind } = await context.params;
  if (!isUploadKind(kind)) {
    return jsonResponse(
      { success: false, error: 'Endpoint unggahan tidak ditemukan.', code: 'NOT_FOUND' },
      404
    );
  }

  const maxBytes = MAX_BYTES_BY_KIND[kind] ?? DEFAULT_MAX_BYTES;
  const contentLength = request.headers.get('content-length');
  if (contentLength !== null) {
    const parsedLength = Number(contentLength);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      const maxMb = Math.floor(maxBytes / (1024 * 1024));
      return jsonResponse(
        {
          success: false,
          error: `Ukuran total berkas melebihi batas maksimum unggahan (${maxMb} MB).`,
          code: 'VALIDATION_ERROR',
        },
        413
      );
    }
  }

  if (!PUBLIC_KINDS.has(kind)) {
    const profile = await getCurrentProfile();
    if (!profile) {
      return jsonResponse(
        {
          success: false,
          error: 'Sesi login telah berakhir. Silakan masuk kembali.',
          code: 'UNAUTHORIZED',
        },
        401
      );
    }
    if (!profile.is_active) {
      return jsonResponse(
        {
          success: false,
          error: 'Akun Anda sedang dinonaktifkan.',
          code: 'ACCOUNT_INACTIVE',
        },
        403
      );
    }
    if (profile.must_change_password) {
      return jsonResponse(
        {
          success: false,
          error: 'Silakan ganti kata sandi terlebih dahulu sebelum mengunggah berkas.',
          code: 'FORBIDDEN',
        },
        403
      );
    }
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse(
      {
        success: false,
        error: 'Gagal membaca data unggahan. Pastikan ukuran berkas tidak melebihi batas.',
        code: 'VALIDATION_ERROR',
      },
      400
    );
  }

  try {
    const result = await dispatchUpload(kind, formData);
    return jsonResponse(result);
  } catch (err) {
    if (err instanceof PayloadParseError) {
      return jsonResponse(
        { success: false, error: err.message, code: 'VALIDATION_ERROR' },
        400
      );
    }
    if (isNextRedirect(err)) {
      return jsonResponse(
        {
          success: false,
          error: 'Anda tidak memiliki akses untuk tindakan ini.',
          code: 'FORBIDDEN',
        },
        403
      );
    }
    console.error(`[Upload API] Error pada ${kind}:`, err);
    return jsonResponse(
      {
        success: false,
        error: 'Terjadi kesalahan saat memproses unggahan di server.',
        code: 'SERVER_ERROR',
      },
      500
    );
  }
}
