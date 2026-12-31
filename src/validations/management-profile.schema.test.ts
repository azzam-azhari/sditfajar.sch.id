import { describe, expect, it } from 'vitest';
import {
  managementMemberSchema,
  managementPageSettingsSchema,
} from './management-profile.schema';

const VALID_SETTINGS = {
  page_badge: 'Struktur Organisasi',
  page_title: 'Manajemen Sekolah',
  page_description: 'Mengenal figur pendidik profesional dan amanah di SDIT Fajar.',
  leaders_eyebrow: 'Jajaran Pimpinan',
  leaders_title: 'Pimpinan Sekolah & Koordinator',
  teachers_eyebrow: 'Pendidik & Tenaga Kependidikan',
  teachers_title: 'Dewan Guru & Wali Kelas',
  teachers_subtitle: 'Didukung oleh 34 guru berkompeten.',
  commitment_title: 'Standar Kualifikasi Tenaga Pendidik',
  commitment_description: 'Seluruh guru melalui proses seleksi ketat sesuai standar sekolah.',
};

describe('managementPageSettingsSchema', () => {
  it('menerima pengaturan halaman yang valid dan men-trim spasi', () => {
    const result = managementPageSettingsSchema.safeParse({
      ...VALID_SETTINGS,
      page_badge: '  Struktur Organisasi  ',
      teachers_subtitle: '   ',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page_badge).toBe('Struktur Organisasi');
      expect(result.data.teachers_subtitle).toBe('');
    }
  });

  it('menolak judul dan deskripsi yang terlalu pendek atau melebihi batas', () => {
    expect(
      managementPageSettingsSchema.safeParse({
        ...VALID_SETTINGS,
        page_title: 'AB',
      }).success
    ).toBe(false);

    expect(
      managementPageSettingsSchema.safeParse({
        ...VALID_SETTINGS,
        page_description: 'Pendek',
      }).success
    ).toBe(false);

    expect(
      managementPageSettingsSchema.safeParse({
        ...VALID_SETTINGS,
        commitment_description: 'a'.repeat(1501),
      }).success
    ).toBe(false);
  });
});

describe('managementMemberSchema', () => {
  it('menerima data pimpinan valid dengan URL relatif maupun HTTPS', () => {
    const relative = managementMemberSchema.safeParse({
      category: 'leader',
      name: '  Ummi Nining Juningsih S.Pd.  ',
      role_title: 'Kepala Sekolah',
      education: 'S1 Syariah',
      description: 'Berpengalaman lebih dari 15 tahun.',
      sort_order: '1',
      is_active: true,
      preset_photo_url: '/foto-guru/kepala%20sekolah.jpg',
    });
    expect(relative.success).toBe(true);
    if (relative.success) {
      expect(relative.data.name).toBe('Ummi Nining Juningsih S.Pd.');
      expect(relative.data.sort_order).toBe(1);
      expect(relative.data.preset_photo_url).toBe('/foto-guru/kepala%20sekolah.jpg');
    }

    const httpsUrl = managementMemberSchema.safeParse({
      category: 'teacher',
      name: 'Ustadz Salman Al-Farisi',
      role_title: 'Guru Komputer',
      education: '',
      description: '',
      sort_order: 5,
      is_active: false,
      preset_photo_url: 'https://example.supabase.co/storage/v1/object/public/images/avatar.webp',
    });
    expect(httpsUrl.success).toBe(true);
    if (httpsUrl.success) {
      expect(httpsUrl.data.education).toBeNull();
      expect(httpsUrl.data.description).toBeNull();
    }
  });

  it('menolak kategori tidak dikenal, urutan negatif/bukan bulat, dan URL foto tidak aman', () => {
    expect(
      managementMemberSchema.safeParse({
        category: 'yayasan',
        name: 'Fulan',
        role_title: 'Pembina',
      }).success
    ).toBe(false);

    expect(
      managementMemberSchema.safeParse({
        category: 'leader',
        name: 'Fulan',
        role_title: 'Kepala Sekolah',
        sort_order: -1,
      }).success
    ).toBe(false);

    expect(
      managementMemberSchema.safeParse({
        category: 'leader',
        name: 'Fulan',
        role_title: 'Kepala Sekolah',
        sort_order: 1.5,
      }).success
    ).toBe(false);

    expect(
      managementMemberSchema.safeParse({
        category: 'leader',
        name: 'Fulan',
        role_title: 'Kepala Sekolah',
        preset_photo_url: 'javascript:alert(1)',
      }).success
    ).toBe(false);

    expect(
      managementMemberSchema.safeParse({
        category: 'leader',
        name: 'Fulan',
        role_title: 'Kepala Sekolah',
        preset_photo_url: 'http://insecure.example.com/foto.jpg',
      }).success
    ).toBe(false);

    expect(
      managementMemberSchema.safeParse({
        category: 'leader',
        name: 'Fulan',
        role_title: 'Kepala Sekolah',
        preset_photo_url: '//evil.example.com/foto.jpg',
      }).success
    ).toBe(false);
  });
});
