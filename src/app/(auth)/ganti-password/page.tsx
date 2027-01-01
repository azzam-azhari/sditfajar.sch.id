import { connection } from 'next/server';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyRound, ShieldAlert } from 'lucide-react';
import { ChangePasswordForm } from './_components/change-password-form';

export const instant = false;

export default async function GantiPasswordPage() {
  await connection();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md space-y-4">
        <Card className="border border-border/80 shadow-sm">
          <CardHeader className="space-y-1.5 pb-4 text-center">
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-lg border border-warning/30 bg-warning/10 text-warning">
              <KeyRound className="h-5 w-5" />
            </div>
            <CardTitle className="text-xl font-semibold tracking-tight text-foreground">
              Wajib Ganti Kata Sandi Perdana
            </CardTitle>
            <CardDescription className="text-xs leading-relaxed text-muted-foreground">
              Demi keamanan akun dan kerahasiaan data sekolah, silakan buat kata sandi baru pribadi Anda sebelum melanjutkan ke dashboard.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="rounded-lg border border-border/80 bg-muted/30 p-3 text-xs text-muted-foreground space-y-1">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <ShieldAlert className="h-4 w-4 text-primary" />
                <span>Ketentuan Kata Sandi Baru:</span>
              </div>
              <ul className="list-inside list-disc pl-1 space-y-0.5 text-[11px]">
                <li>Minimal 8 karakter</li>
                <li>Wajib memuat minimal 1 huruf dan 1 angka</li>
                <li>Jangan gunakan tanggal lahir atau kombinasi yang mudah ditebak</li>
              </ul>
            </div>

            <ChangePasswordForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
