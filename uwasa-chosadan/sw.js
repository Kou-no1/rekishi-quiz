importScripts('./precache.js')
const scope = new URL(self.registration.scope)
const prefix = 'uwasa-hq:' + scope.pathname + ':'
const cacheName = prefix + CACHE_REVISION
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName)
      try {
        await cache.addAll(
          PRECACHE.map((path) => new Request(new URL(path, scope), { cache: 'reload' })),
        )
      } catch (error) {
        await caches.delete(cacheName)
        throw error
      }
    })(),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys()) {
        if (k.startsWith(prefix) && k !== cacheName) await caches.delete(k)
      }
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const req = event.request,
    u = new URL(req.url)
  if (req.method !== 'GET' || u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName)
      const home = u.pathname === scope.pathname || u.pathname === scope.pathname + 'index.html'
      const response = await cache.match(home ? new URL('./index.html', scope).href : req.url)
      if (!response) return fetch(req)
      if (!req.headers.has('range')) return response
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range'))
      if (!range) return response
      const buf = await response.arrayBuffer(),
        start = Number(range[1]),
        end = range[2] ? Math.min(Number(range[2]), buf.byteLength - 1) : buf.byteLength - 1
      if (start > end)
        return new Response(null, {
          status: 416,
          headers: { 'Content-Range': 'bytes */' + buf.byteLength },
        })
      return new Response(buf.slice(start, end + 1), {
        status: 206,
        headers: {
          'Content-Type': response.headers.get('Content-Type'),
          'Content-Range': 'bytes ' + start + '-' + end + '/' + buf.byteLength,
          'Content-Length': String(end - start + 1),
          'Accept-Ranges': 'bytes',
        },
      })
    })(),
  )
})
