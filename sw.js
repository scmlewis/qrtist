/**
 * Service Worker for QR Code Generator
 * Provides offline support and caching for the application
 * GitHub Pages optimized with automatic cache busting
 */

const CACHE_VERSION = 'v27'; // Increment this to bust all caches
const CACHE_NAME = 'qrtist-' + CACHE_VERSION;
const RUNTIME_CACHE = 'qrtist-runtime-' + CACHE_VERSION;

const FILES_TO_CACHE = [
    './',
    './index.html',
    './manifest.json',
    './logo.svg',
    './js/main.js',
    './js/core/polyfill.js',
    './js/core/state.js',
    './js/core/dom.js',
    './js/core/color.js',
    './js/core/toast.js',
    './js/core/hash.js',
    './js/core/sanitize.js',
    './js/core/undo-redo.js',
    './js/core/config.js',
    './js/input/types.js',
    './js/input/fields.js',
    './js/design/circle.js',
    './js/design/render-svg.js',
    './js/design/finder.js',
    './js/design/renderer.js',
    './js/ui/controls.js',
    './js/design/logo.js',
    './js/design/templates.js',
    './js/ui/panels.js',
    './js/ui/menu.js',
    './js/ui/animations.js',
    './js/features/scanner.js',
    './js/features/batch.js',
    './tailwind.min.css',
    './styles.css',
    './qr-bundle.js',
    './icons/icon-192.png',
    './icons/icon-512.png',
    'https://unpkg.com/jsqr@1.4.0/dist/jsQR.js',
    'https://unpkg.com/jszip@3.10.1/dist/jszip.min.js'
];

// CDN assets loaded via <script>/<link> without CORS headers come back as
// "opaque" responses (status 0). cache.add()/addAll() reject those, so they are
// fetched in no-cors mode and the opaque response is stored directly.
const CDN_ASSETS = [
    'https://unpkg.com/lucide@1.86.0',
    'https://api.fontshare.com/v2/css?f[]=satoshi@1,2,3,4,5,6,7,8,9&display=swap'
];

async function precacheCdn() {
    const cache = await caches.open(RUNTIME_CACHE);
    await Promise.all(CDN_ASSETS.map(async (url) => {
        try {
            const res = await fetch(url, { mode: 'no-cors' });
            if (res.ok || res.type === 'opaque') {
                await cache.put(url, res);
            }
        } catch (err) {
            console.warn('[SW] CDN precache failed:', url, err);
        }
    }));
}

// Install event: cache essential files and CDN assets on first load
self.addEventListener('install', (event) => {
    console.log('[SW] Installing service worker...');
    event.waitUntil(
        Promise.all([
            precacheCdn(),
            caches.open(CACHE_NAME).then((cache) => {
                console.log('[SW] Caching app files...');
                return cache.addAll(FILES_TO_CACHE).catch((err) => {
                    console.warn('[SW] Some files could not be cached during install:', err);
                    return Promise.resolve();
                });
            })
        ])
    );
    // Activate immediately (skip waiting for old SW to be released)
    self.skipWaiting();
});

// Activate event: clean up old caches and update clients
self.addEventListener('activate', (event) => {
    console.log('[SW] Activating service worker...');
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            console.log('[SW] Cleaning up old caches...');
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (!cacheName.includes(CACHE_VERSION)) {
                        console.log('[SW] Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
    // Claim all clients immediately
    self.clients.claim();
});

// Fetch event: network-first for app (so edits propagate) and CDN resources
self.addEventListener('fetch', (event) => {
    // Skip non-GET requests
    if (event.request.method !== 'GET') {
        return;
    }

    const url = new URL(event.request.url);
    
    // Skip non-http(s) schemes (chrome-extension, etc.) to avoid Cache API errors
    if (!url.protocol.startsWith('http')) {
        return;
    }
    
    const isExternal = url.origin !== self.location.origin;

    event.respondWith(
        (async () => {
            // Network-first for external CDN resources
            if (isExternal) {
                try {
                    const networkResponse = await fetch(event.request);
                    // Opaque (no-cors) responses have status 0 but are valid and must be cached
                    if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
                        // Cache successful CDN responses
                        const cache = await caches.open(RUNTIME_CACHE);
                        cache.put(event.request, networkResponse.clone()).catch(() => {
                            // Silently ignore cache errors for problematic requests
                        });
                    }
                    return networkResponse;
                } catch (err) {
                    // Fallback to cache if network fails
                    const cachedResponse = await caches.match(event.request);
                    if (cachedResponse) {
                        return cachedResponse;
                    }
                    return new Response('Offline - CDN resource unavailable', { status: 503 });
                }
            }

            // Network-first strategy for same-origin app files so edits show up
            // immediately; fall back to cache only when offline. This prevents
            // stale CSS/JS from being served after a deploy.
            try {
                const networkResponse = await fetch(event.request, { cache: 'no-cache' });
                if (networkResponse && networkResponse.status === 200) {
                    const cache = await caches.open(CACHE_NAME);
                    cache.put(event.request, networkResponse.clone()).catch(() => {
                        // Silently ignore cache errors
                    });
                }
                return networkResponse;
            } catch (err) {
                const cachedResponse = await caches.match(event.request, { ignoreSearch: true });
                if (cachedResponse) {
                    return cachedResponse;
                }
                console.warn('[SW] Fetch failed:', err);
                // Return offline fallback
                return new Response(
                    'Offline - app resources not available',
                    { status: 503, statusText: 'Service Unavailable' }
                );
            }
        })()
    );
});
