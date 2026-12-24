import { supabase } from './supabase'

const chiavePubblica = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export type Evento = 'estrazione' | 'incontro' | 'fase' | 'nuovo_socio'

// Su iPhone PushManager esiste solo nell'app installata (iOS ≥ 16.4).
export function pushSupportato(): boolean {
  return Boolean(chiavePubblica) && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

function base64UrlInBytes(base64: string): Uint8Array<ArrayBuffer> {
  const b64 = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

const avviso = (testo: string) => Object.assign(new Error(testo), { name: 'AvvisoUtente' })

async function registrazione() {
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) throw avviso("Le notifiche funzionano solo nell'app pubblicata.")
  return reg
}

export async function iscrizioneAttuale(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

export async function attivaNotifiche() {
  if (!chiavePubblica) throw avviso('Notifiche non configurate.')
  if ((await Notification.requestPermission()) !== 'granted') {
    throw avviso('Permesso negato: riattiva le notifiche dalle impostazioni del telefono.')
  }
  const reg = await registrazione()
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlInBytes(chiavePubblica) }))
  const { endpoint, keys } = sub.toJSON()
  const { error } = await supabase.rpc('salva_push', { p_endpoint: endpoint!, p_p256dh: keys!.p256dh, p_auth: keys!.auth })
  if (error) throw error
}

export async function disattivaNotifiche() {
  const sub = await iscrizioneAttuale()
  if (!sub) return
  await supabase.rpc('rimuovi_push', { p_endpoint: sub.endpoint })
  await sub.unsubscribe()
}

// Fire-and-forget: un avviso non recapitato non deve bloccare l'azione appena riuscita.
export function avvisa(evento: Evento, extra?: { modificato?: boolean }) {
  void supabase.functions.invoke('notifica', { body: { evento, ...extra } }).then(({ error }) => {
    if (error) console.warn('Notifica non inviata:', error)
  })
}
