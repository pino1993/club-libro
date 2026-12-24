import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'
import type { Messaggio } from './notifiche.ts'

export type Iscrizione = { endpoint: string; p256dh: string; auth: string }

/** false se mancano le chiavi VAPID. */
export function configuraPush(): boolean {
  const pubblica = Deno.env.get('VAPID_PUBLIC_KEY')
  const privata = Deno.env.get('VAPID_PRIVATE_KEY')
  if (!pubblica || !privata) return false
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'https://club-libro.vercel.app', pubblica, privata)
  return true
}

export async function inviaPush(db: SupabaseClient, invii: { iscrizione: Iscrizione; messaggio: Messaggio }[]) {
  const esiti = await Promise.allSettled(
    invii.map(({ iscrizione: s, messaggio }) =>
      webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(messaggio), { TTL: 24 * 3600 }),
    ),
  )

  // 404/410: il dispositivo ha revocato l'iscrizione, la si dimentica.
  const scadute = new Set<string>()
  let fallite = 0
  esiti.forEach((e, i) => {
    if (e.status === 'fulfilled') return
    const codice = (e.reason as { statusCode?: number }).statusCode
    if (codice === 404 || codice === 410) {
      scadute.add(invii[i].iscrizione.endpoint)
    } else {
      fallite++
      console.warn('Invio push fallito:', codice, (e.reason as Error).message)
    }
  })
  if (scadute.size > 0) {
    const { error } = await db.from('push_subscriptions').delete().in('endpoint', [...scadute])
    if (error) console.error('Pulizia iscrizioni fallita:', error)
  }

  return { inviate: esiti.filter((e) => e.status === 'fulfilled').length, rimosse: scadute.size, fallite }
}
