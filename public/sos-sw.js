// Service Worker — SOS & GPS Pendakian (Offline-First PWA)
// KPA Trinawa Bhuwana SMAN 39 Jakarta

const CACHE_NAME = "tnb-sms-loc-pwa-v3";

// URL relatif terhadap lokasi sw.js (bekerja di /web/ maupun root /)
const PRECACHE_URLS = [
  "./sos",
  "./sos/",
  "./sos?mode=pwa",
  "./sos-manifest.webmanifest",
  "./icons/sos-icon-192.png",
  "./icons/sos-icon-512.png",
  "./images/logo-trinawa-bhuwana.png",
  "./favicon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Cache satu per satu agar jika salah satu path berbeda (misal ./sos vs ./sos/), install tidak gagal
      await Promise.allSettled(
        PRECACHE_URLS.map((url) =>
          fetch(url, { cache: "reload" })
            .then((res) => {
              if (res && res.ok) {
                return cache.put(url, res);
              }
            })
            .catch(() => {})
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("tnb-sos-pwa-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Hanya tangani GET request same-origin (jangan ganggu POST ke Google Apps Script)
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 1. Navigasi halaman (terutama /sos): Network-first, fallback cepat ke cache saat offline
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          // Fallback ke halaman /sos yang sudah di-cache
          return (
            (await caches.match("./sos")) ||
            (await caches.match("./sos/")) ||
            new Response(
              "<h1>Mode Offline</h1><p>Buka halaman SOS sekali saat terhubung internet agar tersimpan di perangkat.</p>",
              { headers: { "Content-Type": "text/html; charset=utf-8" } }
            )
          );
        })
    );
    return;
  }

  // 2. Aset statis same-origin (CSS, JS bundle Astro, gambar, icon): Cache-first + update di background
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
