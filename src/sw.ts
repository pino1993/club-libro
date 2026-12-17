/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

declare const self: ServiceWorkerGlobalScope

// Shell e font in cache (lista generata da vite-plugin-pwa); i dati Supabase passano sempre dalla rete.
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html')))

// Il pulsante "Aggiorna" (registerType: 'prompt') chiede di attivare subito la nuova versione.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})

type Notifica = { titolo: string; testo: string; url?: string; tag?: string }

self.addEventListener('push', (event) => {
  const n = (event.data?.json() ?? {}) as Partial<Notifica>
  event.waitUntil(
    self.registration.showNotification(n.titolo ?? 'Club del Libro', {
      body: n.testo ?? '',
      icon: '/pwa-192x192.png',
      badge: '/pwa-64x64.png',
      tag: n.tag,
      data: { url: n.url ?? '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL((event.notification.data as { url?: string } | null)?.url ?? '/', self.location.origin).href
  event.waitUntil(
    (async () => {
      const finestre = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const aperta = finestre.find((c) => new URL(c.url).origin === self.location.origin) as WindowClient | undefined
      if (aperta) {
        await aperta.focus()
        await aperta.navigate(url)
      } else {
        await self.clients.openWindow(url)
      }
    })(),
  )
})
