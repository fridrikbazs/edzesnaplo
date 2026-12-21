// Push értesítések megjelenítése (a Workbox service worker tölti be).
self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch { data = { title: 'SportSörKör', body: event.data && event.data.text() } }
  event.waitUntil(self.registration.showNotification(data.title || 'SportSörKör', {
    body: data.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: { url: data.url || '/' },
    tag: data.tag,
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const c of all) {
      if ('focus' in c) {
        await c.focus()
        if ('navigate' in c) await c.navigate(url)
        return
      }
    }
    await self.clients.openWindow(url)
  })())
})

// Megosztott futásfájl (Web Share Target): eltesszük a cache-be, és megnyitjuk az import oldalt.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'POST' || url.pathname !== '/share-run') return
  event.respondWith((async () => {
    try {
      const form = await event.request.formData()
      const file = form.getAll('file').find((f) => f && typeof f === 'object' && 'arrayBuffer' in f)
      if (file) {
        const cache = await caches.open('shared-run')
        await cache.put('/shared-run-file', new Response(file, { headers: { 'x-file-name': encodeURIComponent(file.name || 'futas') } }))
      }
    } catch (e) {
      // ha nem sikerül, az import oldal szól, hogy nincs fájl
    }
    return Response.redirect(new URL('/#/import-run', self.location.origin).href, 303)
  })())
})
