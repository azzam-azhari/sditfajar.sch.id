import * as React from "react";
import { Suspense } from "react";
import { PublicNavbar } from "@/components/common/public-navbar";
import { PublicFooter } from "@/components/common/public-footer";
import { FloatingWhatsapp } from "@/components/common/floating-whatsapp";
import { JsonLd, schoolSchema, websiteSchema } from "@/components/seo/json-ld";
import { getSchoolNpsn } from "@/lib/data/reference";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const npsn = await getSchoolNpsn();
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground antialiased selection:bg-primary/20 selection:text-primary">
      <Suspense fallback={<div className="h-16 w-full border-b border-border/80 bg-background" />}>
        <PublicNavbar />
      </Suspense>
      <JsonLd data={[schoolSchema(npsn), websiteSchema()]} />
      <main className="flex-1">{children}</main>
      {/* Di aplikasi terinstall (PWA), footer & tombol WA mengambang disembunyikan agar terasa seperti aplikasi. */}
      <div className="standalone:hidden">
        <PublicFooter />
        <FloatingWhatsapp />
      </div>
    </div>
  );
}
