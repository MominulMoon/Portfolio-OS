/*
 * Moon OS service worker — makes the desktop installable and usable offline.
 *   - app shell: network-first with an offline fallback to the cached index.html
 *   - static assets (/themes, /images, /files, /games, /assets, /icons): stale-while-revalidate
 *   - /api/*: never cached (always hits the network)
 * Bump VERSION to invalidate every cached asset after a release.
 */
const VERSION = 'moon-os-v1'
const APP_SHELL = ['/', '/manifest.webmanifest', '/themes/Yaru/status/cof_orange_hex.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return

  const networkFirst = () =>
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone()
          caches.open(VERSION).then((cache) => cache.put('/index.html', copy))
        }
        return response
      })
      .catch(() => caches.match('/index.html'))

  const staleWhileRevalidate = () =>
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(VERSION).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(() => cached)
      return cached || network
    })

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst())
    return
  }
  event.respondWith(staleWhileRevalidate())
})
