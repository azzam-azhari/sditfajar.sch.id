import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { createPublicClient } from '@/lib/supabase/public';
import type { ManagementMemberCategory } from '@/validations/management-profile.schema';

export const MANAGEMENT_PROFILE_TAG = 'management-profile-content';

export interface ManagementPageSettings {
  pageBadge: string;
  pageTitle: string;
  pageDescription: string;
  leadersEyebrow: string;
  leadersTitle: string;
  teachersEyebrow: string;
  teachersTitle: string;
  teachersSubtitle: string;
  commitmentTitle: string;
  commitmentDescription: string;
  updatedAt: string | null;
}

export interface ManagementMemberItem {
  id: string;
  category: ManagementMemberCategory;
  name: string;
  roleTitle: string;
  education: string | null;
  description: string | null;
  photoUrl: string | null;
  photoPath: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicManagementProfile {
  settings: ManagementPageSettings;
  leaders: ManagementMemberItem[];
  teachers: ManagementMemberItem[];
}

const DEFAULT_PHOTO = '/foto-guru/kepala%20sekolah.jpg';

export const DEFAULT_MANAGEMENT_SETTINGS: ManagementPageSettings = {
  pageBadge: 'Struktur Organisasi',
  pageTitle: 'Manajemen Sekolah',
  pageDescription:
    'Mengenal figur-figur pendidik profesional, amanah, dan berdedikasi yang membimbing murid SDIT Fajar setiap hari.',
  leadersEyebrow: 'Jajaran Pimpinan',
  leadersTitle: 'Pimpinan Sekolah & Koordinator',
  teachersEyebrow: 'Pendidik & Tenaga Kependidikan',
  teachersTitle: 'Dewan Guru & Wali Kelas',
  teachersSubtitle:
    'Didukung oleh 34 guru berkompeten dengan dedikasi tinggi pada pendidikan islami.',
  commitmentTitle: 'Standar Kualifikasi Tenaga Pendidik',
  commitmentDescription:
    "Seluruh guru di SDIT Fajar wajib melalui proses seleksi ketat meliputi: kelancaran membaca Al-Qur'an bertajwid, komitmen aqidah shahihah, kompetensi pedagogik sarjana pendidikan linier, serta sertifikasi berkala pembinaan karakter Islam terpadu.",
  updatedAt: null,
};

export const DEFAULT_MANAGEMENT_LEADERS: ManagementMemberItem[] = [
  {
    id: 'default-leader-1',
    category: 'leader',
    name: 'Ummi Nining Juningsih S.Pd.',
    roleTitle: 'Kepala Sekolah',
    education: 'S1 Universitas Al-Azhar Kairo (Syariah) • S2 Manajemen Pendidikan Islam',
    description:
      'Berpengalaman lebih dari 15 tahun dalam manajemen pendidikan Islam terpadu dan pembinaan generasi muda.',
    photoUrl: DEFAULT_PHOTO,
    photoPath: null,
    sortOrder: 1,
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'default-leader-2',
    category: 'leader',
    name: 'Ustadzah Fatimah Azzahra, S.Pd., M.Si.',
    roleTitle: 'Wakil Kepala Sekolah Bidang Kurikulum',
    education: 'S1 Pendidikan Guru SD (UPI) • S2 Evaluasi Pendidikan (UNJ)',
    description:
      'Mendesain integrasi Kurikulum Merdeka berwawasan tauhid dan modul ajar terpadu tingkat sekolah dasar.',
    photoUrl: DEFAULT_PHOTO,
    photoPath: null,
    sortOrder: 2,
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'default-leader-3',
    category: 'leader',
    name: 'Ustadz Ahmad Fauzan, S.Sos.I.',
    roleTitle: 'Wakil Kepala Sekolah Bidang Kesiswaan',
    education: 'S1 Komunikasi Penyiaran Islam (UIN Syarif Hidayatullah Jakarta)',
    description:
      'Memimpin pembinaan karakter murid, kepanduan Pramuka SIT, dan kegiatan ekstrakurikuler sekolah.',
    photoUrl: DEFAULT_PHOTO,
    photoPath: null,
    sortOrder: 3,
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'default-leader-4',
    category: 'leader',
    name: 'Ustadz Hafizh Al-Bantani, Al-Hafizh',
    roleTitle: "Koordinator Tahfidz Al-Qur'an",
    education: "Kulliyatul Qur'an • Sanad Hafalan Qira'at 'Ashim riwayat Hafsh",
    description:
      'Membimbing dan mengawal standarisasi bacaan tahsin serta target hafalan 3 Juz murid SDIT Fajar.',
    photoUrl: DEFAULT_PHOTO,
    photoPath: null,
    sortOrder: 4,
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
];

export const DEFAULT_MANAGEMENT_TEACHERS: ManagementMemberItem[] = [
  {
    id: 'default-teacher-1',
    category: 'teacher',
    name: 'Ustadzah Nurul Hidayah, S.Pd.',
    roleTitle: 'Wali Kelas 1 & Guru Tematik',
    education: null,
    description: null,
    photoUrl: null,
    photoPath: null,
    sortOrder: 1,
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'default-teacher-2',
    category: 'teacher',
    name: 'Ustadz Dedi Kurniawan, S.Si.',
    roleTitle: 'Guru Sains & Pembina Robotic',
    education: null,
    description: null,
    photoUrl: null,
    photoPath: null,
    sortOrder: 2,
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'default-teacher-3',
    category: 'teacher',
    name: 'Ustadzah Siti Aisyah, S.Hum.',
    roleTitle: 'Guru Bahasa Arab & Tahsin',
    education: null,
    description: null,
    photoUrl: null,
    photoPath: null,
    sortOrder: 3,
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'default-teacher-4',
    category: 'teacher',
    name: 'Ustadz Zulfikar, S.Pd.',
    roleTitle: 'Guru Pendidikan Jasmani & Pembina Panahan',
    education: null,
    description: null,
    photoUrl: null,
    photoPath: null,
    sortOrder: 4,
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'default-teacher-5',
    category: 'teacher',
    name: 'Ustadzah Rina Maryana, S.Pd.',
    roleTitle: 'Wali Kelas 3 & Guru Matematika',
    education: null,
    description: null,
    photoUrl: null,
    photoPath: null,
    sortOrder: 5,
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'default-teacher-6',
    category: 'teacher',
    name: 'Ustadz Salman Al-Farisi, S.Kom.',
    roleTitle: 'Laboratorium Komputer & Operator Sistem',
    education: null,
    description: null,
    photoUrl: null,
    photoPath: null,
    sortOrder: 6,
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
];

export function mapManagementSettingsRow(
  row: {
    page_badge: string;
    page_title: string;
    page_description: string;
    leaders_eyebrow: string;
    leaders_title: string;
    teachers_eyebrow: string;
    teachers_title: string;
    teachers_subtitle: string;
    commitment_title: string;
    commitment_description: string;
    updated_at: string;
  } | null
): ManagementPageSettings {
  if (!row) return DEFAULT_MANAGEMENT_SETTINGS;
  return {
    pageBadge: row.page_badge,
    pageTitle: row.page_title,
    pageDescription: row.page_description,
    leadersEyebrow: row.leaders_eyebrow,
    leadersTitle: row.leaders_title,
    teachersEyebrow: row.teachers_eyebrow,
    teachersTitle: row.teachers_title,
    teachersSubtitle: row.teachers_subtitle,
    commitmentTitle: row.commitment_title,
    commitmentDescription: row.commitment_description,
    updatedAt: row.updated_at,
  };
}

export function mapManagementMemberRow(row: {
  id: string;
  category: string;
  name: string;
  role_title: string;
  education: string | null;
  description: string | null;
  photo_url: string | null;
  photo_path: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}): ManagementMemberItem {
  return {
    id: row.id,
    category: row.category === 'teacher' ? 'teacher' : 'leader',
    name: row.name,
    roleTitle: row.role_title,
    education: row.education,
    description: row.description,
    photoUrl: row.photo_url,
    photoPath: row.photo_path,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Konten publik halaman `/profil/manajemen`, di-cache lintas request.
 * Menggunakan client anon tanpa cookie agar aman di dalam Next.js 16 `'use cache'`.
 */
export async function getPublicManagementProfile(): Promise<PublicManagementProfile> {
  'use cache';
  cacheLife('minutes');
  cacheTag(MANAGEMENT_PROFILE_TAG);

  try {
    const supabase = createPublicClient();
    const [settingsRes, membersRes] = await Promise.all([
      supabase
        .from('management_page_settings')
        .select(
          'page_badge, page_title, page_description, leaders_eyebrow, leaders_title, teachers_eyebrow, teachers_title, teachers_subtitle, commitment_title, commitment_description, updated_at'
        )
        .eq('singleton_key', 'main')
        .maybeSingle(),
      supabase
        .from('management_members')
        .select(
          'id, category, name, role_title, education, description, photo_url, photo_path, sort_order, is_active, created_at, updated_at'
        )
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
    ]);

    if (settingsRes.error || membersRes.error) {
      console.warn(
        '[ManagementProfile] Gagal memuat data publik:',
        settingsRes.error?.message || membersRes.error?.message
      );
      return {
        settings: DEFAULT_MANAGEMENT_SETTINGS,
        leaders: DEFAULT_MANAGEMENT_LEADERS,
        teachers: DEFAULT_MANAGEMENT_TEACHERS,
      };
    }

    const mappedMembers = (membersRes.data ?? []).map(mapManagementMemberRow);
    return {
      settings: mapManagementSettingsRow(settingsRes.data),
      leaders: mappedMembers.filter((m) => m.category === 'leader'),
      teachers: mappedMembers.filter((m) => m.category === 'teacher'),
    };
  } catch (err) {
    console.warn('[ManagementProfile] Error tak terduga saat memuat data publik:', err);
    return {
      settings: DEFAULT_MANAGEMENT_SETTINGS,
      leaders: DEFAULT_MANAGEMENT_LEADERS,
      teachers: DEFAULT_MANAGEMENT_TEACHERS,
    };
  }
}
