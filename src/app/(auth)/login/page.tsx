import { Suspense } from 'react';
import { connection } from 'next/server';
import Image from 'next/image';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { LoginForm } from './_components/login-form';

export const instant = false;

export default async function LoginPage() {
  await connection();
  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex justify-center gap-2 md:justify-start">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <Image src="/logo.png" alt="Logo SDIT Fajar" width={28} height={28} className="rounded-md" />
            SDIT Fajar
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs">
            <Suspense fallback={<Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />}>
              <LoginForm />
            </Suspense>
          </div>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-primary lg:flex lg:flex-col lg:items-center lg:justify-center lg:p-10 lg:text-primary-foreground">
        <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary to-primary-foreground/20" />
        <div className="relative flex max-w-sm flex-col items-center gap-6 text-center">
          <div className="rounded-2xl bg-primary-foreground/95 p-5 shadow-lg">
            <Image src="/logo.png" alt="" width={120} height={120} />
          </div>
          <h2 className="text-3xl font-bold tracking-tight">Portal Akademik Terpadu</h2>
          <p className="text-primary-foreground/80">
            Materi, nilai, presensi, dan layanan sekolah SDIT Fajar dalam satu tempat.
          </p>
        </div>
      </div>
    </div>
  );
}
