const CACHE_NAME = 'daily-azkar-v7';
const RUNTIME_CACHE = 'daily-azkar-runtime-v1';
const ACTIVE_CACHES = [CACHE_NAME, RUNTIME_CACHE];

// Precache only verified same-origin local assets (no external CDN URLs in addAll)
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './about.html',
  './azkar_menu.html',
  './calculator.html',
  './eidain.html',
  './evening.html',
  './hajj.html',
  './jawami_dua.html',
  './juma.html',
  './kahf_full.html',
  './morning.html',
  './munasabat.html',
  './namaz.html',
  './quran.html',
  './quran_madani.html',
  './quran_maliksaud.html',
  './ramadan.html',
  './salah.html',
  './sleeping.html',
  './surah_mulk.html',
  './surah_sajdah.html',
  './zakat.html',
  './manifest.json',
  './pwa.css',
  './pwa.js',
  './prayer_engine.js',
  './qibla.html',
  './reminders.html',
  './icon-192.png',
  './icon-512.png',
  './my_logo.png',
  './css/theme_tokens.css',
  './css/daily_theme.css',
  './css/surah_theme.css',
  './js/daily_theme.js',
  './js/azkar_typography.js',
  './api/india-prayer/india-config.json',
  './api/india-prayer/india-engine.js',
  './data/daily_365.js',
  './data/bhatkal_shafi.js',
  './vendor/swiper-bundle.min.css',
  './vendor/swiper-bundle.min.js',
  './vendor/quran_names.js',
  './fonts/jameel.ttf',
  './fonts/amiri.ttf',
  './fonts/arabi_quran.ttf',
  './fonts/noto_naskh_arabic.ttf',
  './fonts/scheherazade_new.ttf',
  './fonts/scheherazade_new1.ttf',
  './fonts/tiro_bangla.ttf',
  './fonts/tiro_hindi.ttf',
  './eid/index.html',
  './eid/style.css',
  './eid/script.js'
];

// External UI assets eligible for safe runtime caching (excludes live APIs & large Mushaf page sets)
function isCacheableExternalAsset(url) {
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.indexOf('/npm/swiper') === 0) {
    return true;
  }
  if (url.hostname === 'cdnjs.cloudflare.com' && url.pathname.indexOf('/ajax/libs/font-awesome') === 0) {
    return true;
  }
  if (url.hostname === 'i.pinimg.com' || url.hostname === 'upload.wikimedia.org') {
    return true;
  }
  return false;
}

// Install Event: precache local app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

// Activate Event: clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (!ACTIVE_CACHES.includes(cache)) {
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch Event: safe offline-capable routing with graceful fallbacks
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Same-origin requests
  if (url.origin === self.location.origin) {
    // HTML page navigations: network-first with cache fallback
    if (event.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
      event.respondWith(
        fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.ok) {
              const copy = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            }
            return networkResponse;
          })
          .catch(() => {
            return caches.match(event.request, { ignoreSearch: true }).then((cached) => {
              return cached || caches.match('./index.html');
            });
          })
      );
      return;
    }

    // Local fonts, styles, scripts, icons: cache-first with runtime update
    event.respondWith(
      caches.match(event.request, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.ok) {
              const copy = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            }
            return networkResponse;
          })
          .catch(() => new Response('', { status: 504, statusText: 'Offline' }));
      })
    );
    return;
  }

  // External UI CDN assets (Swiper, Font Awesome, background/badge): safe stale-while-revalidate
  if (isCacheableExternalAsset(url)) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then((cache) => {
        return cache.match(event.request).then((cached) => {
          const networkFetch = fetch(event.request)
            .then((networkResponse) => {
              if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
                cache.put(event.request, networkResponse.clone());
              }
              return networkResponse;
            })
            .catch(() => cached || new Response('', { status: 504, statusText: 'Offline' }));

          return cached || networkFetch;
        });
      })
    );
  }
});
