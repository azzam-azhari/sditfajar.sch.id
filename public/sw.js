/*
 * Service worker minimal untuk PWA SDIT Fajar.
 * Sengaja TIDAK meng-cache halaman/data dashboard (data sekolah bersifat pribadi & cepat berubah).
 * Hanya menyediakan halaman offline (beserta logonya) saat navigasi gagal karena tidak ada jaringan.
 */
const CACHE = "sditfajar-offline-v2";
const OFFLINE_URL = "/offline.html";
// Aset kecil yang dibutuhkan halaman offline. Jaga daftar ini tetap pendek.
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(OFFLINE_URL);
        return cached || Response.error();
      }),
    );
    return;
  }

  // Aset halaman offline: ambil dari cache dulu agar tetap tampil tanpa jaringan.
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !PRECACHE.includes(url.pathname)) return;

  event.respondWith(caches.match(url.pathname).then((cached) => cached || fetch(request)));
});
