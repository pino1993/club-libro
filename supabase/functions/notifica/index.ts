import { createClient } from 'npm:@supabase/supabase-js@2'
import { configuraPush, inviaPush, type Iscrizione } from '../_shared/invio.ts'
import { messaggioEstrazione, messaggioFase, messaggioIncontro, messaggioNuovoSocio, type Messaggio } from '../_shared/notifiche.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}

// Il chiamante dice solo COSA è successo: testo e destinatari si ricavano dal database.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Metodo non consentito' }, 405)

  if (!configuraPush()) return json({ error: 'Notifiche non configurate' }, 503)

  const url = Deno.env.get('SUPABASE_URL')!
  const utente = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: auth } = await utente.auth.getUser()
  if (!auth.user) return json({ error: 'Accesso richiesto' }, 401)

  const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: chi, error: erroreProfilo } = await db.from('profiles').select('nome, ruolo, stato, created_at').eq('id', auth.user.id).maybeSingle()
  if (erroreProfilo) {
    console.error(erroreProfilo)
    return json({ error: 'Lettura profilo fallita' }, 500)
  }
  if (!chi) return json({ error: 'Profilo non trovato' }, 403)

  const { evento, modificato } = (await req.json().catch(() => ({}))) as { evento?: unknown; modificato?: unknown }
  let messaggio: Messaggio | null = null
  let soloAdmin = false

  if (evento === 'nuovo_socio') {
    // Solo chi è appena arrivato può avvisare gli admin di sé stesso.
    const recente = Date.now() - new Date(chi.created_at).getTime() < 7 * 24 * 3600 * 1000
    if (chi.stato !== 'in_attesa' || !recente) return json({ error: 'Non consentito' }, 403)
    messaggio = messaggioNuovoSocio(chi.nome)
    soloAdmin = true
  } else if (['estrazione', 'incontro', 'fase'].includes(String(evento))) {
    if (chi.ruolo !== 'admin' || chi.stato !== 'attivo') return json({ error: 'Solo un admin invia avvisi' }, 403)
    const { data: libro, error: erroreLibro } = await db
      .from('books')
      .select('titolo, autore, incontro:meetings(data_ora, luogo, fase)')
      .eq('stato', 'in_lettura')
      .maybeSingle()
    if (erroreLibro) {
      console.error(erroreLibro)
      return json({ error: 'Lettura libro fallita' }, 500)
    }
    if (!libro) return json({ error: 'Nessun libro in lettura' }, 409)
    const incontro = Array.isArray(libro.incontro) ? libro.incontro[0] : libro.incontro

    if (evento === 'estrazione') messaggio = messaggioEstrazione(libro.titolo, libro.autore)
    else if (evento === 'incontro' && incontro) messaggio = messaggioIncontro(incontro.data_ora, incontro.luogo, modificato === true)
    else if (evento === 'fase' && incontro) messaggio = messaggioFase(incontro.fase, libro.titolo)
  } else {
    return json({ error: 'Evento sconosciuto' }, 400)
  }
  if (!messaggio) return json({ inviate: 0, rimosse: 0 })

  let query = db
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth, profilo:profiles!inner(stato, ruolo)')
    .eq('profilo.stato', 'attivo')
    .neq('user_id', auth.user.id)
  if (soloAdmin) query = query.eq('profilo.ruolo', 'admin')
  const { data, error } = await query
  if (error) {
    console.error(error)
    return json({ error: 'Lettura iscrizioni fallita' }, 500)
  }
  const daAvvisare = messaggio
  return json(await inviaPush(db, (data as Iscrizione[]).map((iscrizione) => ({ iscrizione, messaggio: daAvvisare }))))
})
