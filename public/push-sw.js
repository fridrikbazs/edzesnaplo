// Push értesítések megjelenítése (a Workbox service worker tölti be).
// Típusonként más rezgés és gombok; a kis ikon (badge) egyszínű, hogy az Android állapotsorában is szép legyen.
const STYLE = {
  reminder: { vibrate: [200, 100, 200], actions: [{ action: 'open', title: 'Indulok 💪' }, { action: 'dismiss', title: 'Később' }], requireInteraction: false },
  invite: { vibrate: [100, 60, 100, 60, 250], actions: [{ action: 'open', title: 'Megnézem' }] },
  activity: { vibrate: [80], actions: [{ action: 'open', title: 'Megnézem' }] },
  social: { vibrate: [60] },
  beer: { vibrate: [120, 80, 120], actions: [{ action: 'open', title: 'Sörszámláló 🍺' }] },
  weekly: { vibrate: [100], actions: [{ action: 'open', title: 'Statisztika' }] },
  fun: { vibrate: [50, 40, 50] },
}

self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch { data = { title: 'SportSörKör', body: event.data && event.data.text() } }
  const st = STYLE[data.kind] || {}
  event.waitUntil(self.registration.showNotification(data.title || 'SportSörKör', {
    body: data.body || '',
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    data: { url: data.url || '/' },
    tag: data.tag,
    renotify: Boolean(data.tag),
    timestamp: Date.now(),
    lang: 'hu',
    vibrate: st.vibrate,
    actions: st.actions,
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  if (event.action === 'dismiss') return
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
