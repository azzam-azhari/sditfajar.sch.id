import { connection } from 'next/server';
import { Constants } from '@/types/database.types';
import { requirePermission, requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { clampPage, getPaginationRange, parsePage, parsePageSize } from '@/lib/pagination';
import { SpmbVerificationClient, ApplicationItem } from './_components/spmb-verification-client';

export const instant = false;

interface PageProps {
  searchParams: Promise<{
    search?: string;
    status?: string;
    wave?: string;
    page?: string;
    limit?: string;
  }>;
}

export default async function AdminSpmbVerificationPage(props: PageProps) {
  await connection();
  // Admin & super admin selalu boleh; guru hanya bila jabatannya punya permission spmb.kelola.
  await requireRole(['admin', 'super_admin', 'guru']);
  await requirePermission('spmb.kelola');
  const searchParams = await props.searchParams;
  const supabase = await createClient();

  const currentPage = parsePage(searchParams.page);
  const pageSize = parsePageSize(searchParams.limit);
  const { from, to } = getPaginationRange(currentPage, pageSize);

  const status = Constants.public.Enums.registration_status.find((s) => s === searchParams.status);
  const cleanSearch = (searchParams.search ?? '').trim().replace(/[^\p{L}\p{N}\s@.+-]/gu, '');

  // Bangun query Supabase dengan filter server-side
  const buildQuery = (headOnly = false) => {
    let query = supabase
      .from('student_registration_applications')
      .select(
        headOnly
          ? 'id'
          : `
      id,
      admission_wave_id,
      registration_number,
      student_name,
      nik,
      nisn,
      gender,
      birth_place,
      birth_date,
      address,
      parent_name,
      parent_phone,
      parent_email,
      father_name,
      father_occupation,
      mother_name,
      mother_occupation,
      nickname,
      total_siblings,
      child_number,
      hobby,
      achievements,
      medical_history,
      father_education,
      mother_education,
      parent_address,
      status,
      observation_score,
      admin_notes,
      promoted_at,
      created_at,
      admission_waves (
        id,
        title,
        wave_number
      ),
      student_registration_documents (
        id,
        document_type,
        file_path,
        original_filename,
        mime_type,
        file_size,
        file_url
      )
    `,
        headOnly ? { count: 'exact', head: true } : { count: 'exact' }
      );

    if (status) {
      query = query.eq('status', status);
    }

    if (searchParams.wave && searchParams.wave !== 'all') {
      query = query.eq('admission_wave_id', searchParams.wave);
    }

    if (cleanSearch) {
      query = query.or(
        ['student_name', 'registration_number', 'parent_name', 'parent_phone']
          .map((column) => `${column}.ilike."%${cleanSearch}%"`)
          .join(',')
      );
    }

    return query;
  };

  const [
    initialRes,
    { data: waves },
    { data: classrooms },
  ] = await Promise.all([
    buildQuery().order('created_at', { ascending: false }).range(from, to),
    supabase.from('admission_waves').select('id, title, wave_number').order('wave_number'),
    supabase
      .from('classrooms')
      .select('id, name, academic_years!inner(is_active)')
      .eq('is_active', true)
      .eq('academic_years.is_active', true)
      .order('name'),
  ]);

  if (initialRes.error && initialRes.error.code !== 'PGRST103') {
    throw new Error(`Gagal memuat data pendaftaran SPMB: ${initialRes.error.message}`);
  }

  let applications = initialRes.data ?? [];
  let totalCount = initialRes.count ?? 0;
  let effectivePage = currentPage;

  if (initialRes.error?.code === 'PGRST103') {
    const countRes = await buildQuery(true);
    if (countRes.error) {
      throw new Error(`Gagal memuat data pendaftaran SPMB: ${countRes.error.message}`);
    }
    totalCount = countRes.count ?? 0;
    effectivePage = clampPage(currentPage, totalCount, pageSize);
    if (totalCount > 0) {
      const clampedRange = getPaginationRange(effectivePage, pageSize);
      const clampedRes = await buildQuery()
        .order('created_at', { ascending: false })
        .range(clampedRange.from, clampedRange.to);
      if (clampedRes.error) {
        throw new Error(`Gagal memuat data pendaftaran SPMB: ${clampedRes.error.message}`);
      }
      applications = clampedRes.data ?? [];
      totalCount = clampedRes.count ?? totalCount;
    } else {
      applications = [];
    }
  } else {
    const clampedPage = clampPage(currentPage, totalCount, pageSize);
    if (totalCount > 0 && currentPage > clampedPage) {
      effectivePage = clampedPage;
      const clampedRange = getPaginationRange(effectivePage, pageSize);
      const clampedRes = await buildQuery()
        .order('created_at', { ascending: false })
        .range(clampedRange.from, clampedRange.to);
      if (clampedRes.error) {
        throw new Error(`Gagal memuat data pendaftaran SPMB: ${clampedRes.error.message}`);
      }
      applications = clampedRes.data ?? [];
      totalCount = clampedRes.count ?? totalCount;
    } else if (totalCount === 0) {
      effectivePage = 1;
    }
  }

  // Batch generate signed URL untuk private bucket 'registration-files'
  const adminClient = createAdminClient();
  const rawApplications = applications as unknown as ApplicationItem[];
  const allDocPaths = rawApplications
    .flatMap((app) => (app.student_registration_documents || []).map((d) => d.file_path))
    .filter(Boolean);

  let signedUrlMap: Record<string, string> = {};
  if (allDocPaths.length > 0) {
    try {
      const { data: signedResults, error: signError } = await adminClient.storage
        .from('registration-files')
        .createSignedUrls(allDocPaths, 3600); // Masa aktif 1 jam

      if (!signError && signedResults) {
        signedUrlMap = signedResults.reduce((acc, item) => {
          if (item.path && item.signedUrl) {
            acc[item.path] = item.signedUrl;
          }
          return acc;
        }, {} as Record<string, string>);
      }
    } catch (err) {
      console.error('Gagal generate batch signed url berkas pendaftaran:', err);
    }
  }

  const enrichedApplications = rawApplications.map((app) => ({
    ...app,
    student_registration_documents: (app.student_registration_documents || []).map((doc) => ({
      ...doc,
      file_url: signedUrlMap[doc.file_path] || doc.file_url || null,
    })),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Verifikasi Pendaftaran SPMB Online
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Tinjau berkas pendaftaran calon murid baru, periksa kelengkapan administrasi, dan promosikan siswa terpilih ke basis data akademik aktif.
        </p>
      </div>

      <SpmbVerificationClient
        applications={enrichedApplications}
        waves={waves || []}
        classrooms={classrooms || []}
        totalCount={totalCount}
        page={effectivePage}
        pageSize={pageSize}
      />
    </div>
  );
}
