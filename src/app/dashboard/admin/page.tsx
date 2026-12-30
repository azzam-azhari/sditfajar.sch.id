import { requireRole } from '@/lib/supabase/auth-helpers';
import { createClient } from '@/lib/supabase/server';
import { getActiveAcademicYear, getActiveSemester } from '@/lib/data/reference';
import { SectionCards, MetricCardItem } from '@/components/section-cards';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import {
  School,
  UserCheck,
  CalendarDays,
  BookOpen,
  Building2,
  Newspaper,
  ArrowRight,
} from 'lucide-react';

export const instant = false;

export default async function AdminDashboardPage() {
  const { profile } = await requireRole(['admin', 'super_admin']);
  const supabase = await createClient();

  const [activeYear, activeSemester] = await Promise.all([
    getActiveAcademicYear(),
    getActiveSemester(),
  ]);

  const [
    { count: totalStudents },
    { count: totalTeachers },
    { count: totalClassrooms },
    { count: pendingSpmb },
  ] = await Promise.all([
    supabase.from('students').select('*', { count: 'exact', head: true }).eq('is_active', true),
    supabase.from('teachers').select('*', { count: 'exact', head: true }).eq('is_active', true),
    activeYear
      ? supabase
          .from('classrooms')
          .select('*', { count: 'exact', head: true })
          .eq('is_active', true)
          .eq('academic_year_id', activeYear.id)
      : Promise.resolve({ count: 0 }),
    supabase
      .from('student_registration_applications')
      .select('*', { count: 'exact', head: true })
      .in('status', ['submitted', 'under_review']),
  ]);

  const yearName = activeYear?.name || '-';
  const semName = activeSemester?.name || '-';

  const cardsData: MetricCardItem[] = [
    {
      description: 'Murid Aktif Terdaftar',
      title: `${totalStudents || 0} Siswa`,
      badgeText: yearName,
      footerTitle: 'Data pokok kependidikan',
      footerSubtitle: 'Tercatat dalam rombel aktif',
      icon: 'graduation-cap',
    },
    {
      description: 'Pendidik & Tenaga Guru',
      title: `${totalTeachers || 0} Guru`,
      badgeText: 'Aktif',
      footerTitle: 'Penugasan mengajar & wali kelas',
      footerSubtitle: 'Kurikulum Islam Terpadu',
      icon: 'users',
    },
    {
      description: 'Rombongan Belajar (Rombel)',
      title: `${totalClassrooms || 0} Kelas`,
      badgeText: 'Aktif',
      footerTitle: 'Kapasitas terdistribusi',
      footerSubtitle: 'Tingkat 1 sampai 6',
      icon: 'school',
    },
    {
      description: 'Verifikasi SPMB Baru',
      title: `${pendingSpmb || 0} Calon`,
      badgeText: 'Perlu Tinjauan',
      footerTitle: 'Pendaftaran daring calon murid',
      footerSubtitle: 'Pemeriksaan berkas & promosi',
      icon: 'user-check',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-border/80">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Dashboard Administrator Akademik
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Selamat datang, <span className="font-medium text-foreground">{profile.name}</span>. Periode aktif operasional:{' '}
            <span className="font-semibold text-primary">{yearName} ({semName})</span>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild size="sm" variant="default" className="text-xs">
            <Link href="/dashboard/admin/spmb" className="flex items-center gap-1.5">
              <UserCheck className="size-3.5" />
              <span>Verifikasi SPMB</span>
            </Link>
          </Button>
        </div>
      </div>

      <SectionCards cards={cardsData} />

      <div className="grid grid-cols-1 gap-6">
        <div className="grid items-start gap-4 md:grid-cols-2">
          <Card className="border-border/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Manajemen Master Akademik</CardTitle>
              <CardDescription className="text-xs">
                Akses cepat pengaturan data operasional sekolah
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button asChild variant="outline" className="w-full justify-between text-xs h-9">
                <Link href="/dashboard/admin/tahun-ajaran">
                  <span className="flex items-center gap-2">
                    <CalendarDays className="size-3.5 text-primary" />
                    Tahun Ajaran & Periode
                  </span>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                </Link>
              </Button>

              <Button asChild variant="outline" className="w-full justify-between text-xs h-9">
                <Link href="/dashboard/admin/rombel">
                  <span className="flex items-center gap-2">
                    <School className="size-3.5 text-primary" />
                    Rombel & Wali Kelas
                  </span>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                </Link>
              </Button>

              <Button asChild variant="outline" className="w-full justify-between text-xs h-9">
                <Link href="/dashboard/admin/mapel">
                  <span className="flex items-center gap-2">
                    <BookOpen className="size-3.5 text-primary" />
                    Master Mata Pelajaran
                  </span>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                </Link>
              </Button>

              <Button asChild variant="outline" className="w-full justify-between text-xs h-9">
                <Link href="/dashboard/admin/sarana-prasarana">
                  <span className="flex items-center gap-2">
                    <Building2 className="size-3.5 text-primary" />
                    Data Sarana Prasarana
                  </span>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                </Link>
              </Button>

              <Button asChild variant="outline" className="w-full justify-between text-xs h-9">
                <Link href="/dashboard/berita">
                  <span className="flex items-center gap-2">
                    <Newspaper className="size-3.5 text-primary" />
                    Publikasi Berita Sekolah
                  </span>
                  <ArrowRight className="size-3.5 text-muted-foreground" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
