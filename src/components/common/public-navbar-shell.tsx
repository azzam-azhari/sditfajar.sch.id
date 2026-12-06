"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * Elemen <header> navbar publik. Dipisah sebagai client component agar bisa tahu halaman aktif:
 * di Beranda, saat dibuka sebagai PWA terinstall di HP/tablet, latar navbar dibuat transparan 10%.
 * Browser biasa dan desktop tidak terpengaruh.
 */
export function PublicNavbarShell({ children }: { children: React.ReactNode }) {
  const isHome = usePathname() === "/";

  return (
    <header
      className={cn(
        "sticky top-0 z-50 h-16 w-full border-b border-border/80 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/80 transition-colors shadow-xs",
        isHome &&
          "standalone:max-lg:bg-background/10 standalone:max-lg:supports-[backdrop-filter]:bg-background/10",
      )}
    >
      {children}
    </header>
  );
}
