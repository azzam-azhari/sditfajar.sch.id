"use client";

import { useEffect } from "react";

/** Mendaftarkan service worker PWA (/sw.js). Tidak merender apa pun. */
export function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
    // Gagal daftar (mis. browser privat) tidak boleh mengganggu halaman.
  });
}

export function ServiceWorkerRegister() {
  useEffect(() => {
    registerServiceWorker();
  }, []);
  return null;
}
