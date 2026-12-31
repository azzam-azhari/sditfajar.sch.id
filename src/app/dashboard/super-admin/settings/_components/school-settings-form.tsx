'use client';

import * as React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { removeSchoolLogoAction, updateSchoolSettingsAction } from '@/actions/super-admin.actions';
import { FileDropzone } from '@/components/common/file-dropzone';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import { STORAGE_BUCKET_RULES } from '@/types/storage.types';
import { useRouter } from 'next/navigation';
import { School, Hash, Phone, Mail, MapPin, Globe, Save, ImageUp } from 'lucide-react';

const LOGO_RULE = STORAGE_BUCKET_RULES.images;

interface SchoolSettingsItem {
  id?: string;
  school_name?: string;
  npsn?: string | null;
  address?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  maps_url?: string | null;
  logo_url?: string | null;
}

export function SchoolSettingsForm({
  initialSettings,
}: {
  initialSettings?: SchoolSettingsItem | null;
}) {
  const [isPending, startTransition] = React.useTransition();
  const [logoPending, startLogoTransition] = React.useTransition();
  const router = useRouter();
  const [logoFile, setLogoFile] = React.useState<File | null>(null);
  const logoUrl = initialSettings?.logo_url ?? null;
  const {
    progress: logoProgress,
    isUploading: isLogoUploading,
    upload: uploadLogoFile,
    cancel: cancelLogoUpload,
    reset: resetLogoUpload,
  } = useUploadProgress();

  const uploadLogo = async () => {
    if (!logoFile) return;
    const formData = new FormData();
    formData.append('file', logoFile);
    const res = await uploadLogoFile<{ logo_url: string }>('/api/uploads/school-logo', formData, {
      fileName: logoFile.name,
      uploadingLabel: 'Mengunggah logo sekolah…',
      processingLabel: 'Menyimpan logo sekolah…',
    });
    if (res.cancelled) {
      toast.info('Unggahan logo sekolah dibatalkan.');
      return;
    }
    if (res.success) {
      toast.success(res.message);
      setLogoFile(null);
      router.refresh();
    } else toast.error(res.error);
  };

  const removeLogo = () =>
    startLogoTransition(async () => {
      const res = await removeSchoolLogoAction();
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else toast.error(res.error);
    });

  const [schoolName, setSchoolName] = React.useState(
    initialSettings?.school_name || 'SDIT Fajar'
  );
  const [npsn, setNpsn] = React.useState(initialSettings?.npsn || '');
  const [address, setAddress] = React.useState(
    initialSettings?.address || 'Jl. H. Dimun Raya No. 45, Sukamaju, Cilodong, Kota Depok, Jawa Barat'
  );
  const [phone, setPhone] = React.useState(
    initialSettings?.phone || '(021) 7782-9901'
  );
  const [whatsapp, setWhatsapp] = React.useState(
    initialSettings?.whatsapp || '0812-9876-5430'
  );
  const [email, setEmail] = React.useState(
    initialSettings?.email || 'info@sdit-fajar.sch.id'
  );
  const [mapsUrl, setMapsUrl] = React.useState(
    initialSettings?.maps_url || ''
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateSchoolSettingsAction({
        school_name: schoolName,
        npsn,
        address,
        phone,
        whatsapp,
        email,
        maps_url: mapsUrl || null,
      });

      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.error);
      }
    });
  };

  return (
    <div className="space-y-6">
      <Card className="border-border/80">
        <CardHeader>
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <ImageUp className="size-4 text-primary" />
            Logo Sekolah
          </CardTitle>
          <CardDescription className="text-xs">
            Tampil pada kuitansi pembayaran. JPG, PNG, atau WebP, maks. 5 MB; disarankan persegi dengan latar transparan.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <FileDropzone
            id="school-logo"
            file={logoFile}
            onChange={(file) => {
              resetLogoUpload();
              setLogoFile(file);
            }}
            accept={LOGO_RULE.allowedExtensions}
            maxSizeBytes={LOGO_RULE.maxSizeBytes}
            previewVariant="logo"
            compressionPreset="logo"
            existingPreviewUrl={logoUrl}
            existingFileLabel={logoUrl ? 'Logo sekolah saat ini' : null}
            onRemoveExisting={logoUrl ? removeLogo : undefined}
            disabled={logoPending || isLogoUploading}
            uploadProgress={logoProgress}
            onCancelUpload={cancelLogoUpload}
            onReject={(msg) => toast.error(msg)}
            emptyTitle="Pilih logo sekolah"
          />
          {logoFile && (
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                className="text-xs h-9"
                disabled={logoPending || isLogoUploading}
                onClick={uploadLogo}
              >
                <ImageUp className="size-3.5 mr-1.5" />
                {isLogoUploading ? 'Mengunggah…' : 'Unggah Logo'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    <form onSubmit={handleSubmit}>
      <Card className="border-border/80">
        <CardHeader>
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <School className="size-4 text-primary" />
            Profil & Kontak Resmi SDIT Fajar
          </CardTitle>
          <CardDescription className="text-xs">
            Perubahan identitas ini langsung berdampak pada footer web publik, kwitansi cetak, dan portal SPMB.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Nama Resmi Institusi Sekolah</Label>
              <Input
                required
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="text-xs h-9"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <Hash className="size-3 text-muted-foreground" />
                NPSN (Nomor Pokok Sekolah Nasional)
              </Label>
              <Input
                required
                inputMode="numeric"
                maxLength={8}
                pattern="\d{8}"
                title="NPSN terdiri dari 8 digit angka"
                value={npsn}
                onChange={(e) => setNpsn(e.target.value.replace(/\D/g, ''))}
                className="text-xs h-9 font-mono"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs flex items-center gap-1.5">
              <MapPin className="size-3 text-muted-foreground" />
              Alamat Lengkap Sekolah
            </Label>
            <Input
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="text-xs h-9"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <Phone className="size-3 text-muted-foreground" />
                Nomor Telepon Kantor
              </Label>
              <Input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="text-xs h-9"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <Phone className="size-3 text-emerald-600" />
                Nomor WhatsApp Layanan SPMB / Sekolah
              </Label>
              <Input
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="text-xs h-9 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <Mail className="size-3 text-muted-foreground" />
                Alamat Email Resmi Sekolah
              </Label>
              <Input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="text-xs h-9 font-mono"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <Globe className="size-3 text-muted-foreground" />
                Tautan Embed Google Maps (Opsional)
              </Label>
              <Input
                type="url"
                placeholder="https://maps.google.com/..."
                value={mapsUrl}
                onChange={(e) => setMapsUrl(e.target.value)}
                className="text-xs h-9"
              />
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex justify-end pt-2 border-t border-border/60">
          <Button type="submit" size="sm" className="text-xs h-9" disabled={isPending}>
            <Save className="size-3.5 mr-1.5" />
            {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
          </Button>
        </CardFooter>
      </Card>
    </form>
    </div>
  );
}
