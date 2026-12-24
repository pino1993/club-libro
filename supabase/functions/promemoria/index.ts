import { createClient } from 'npm:@supabase/supabase-js@2'
import { configuraPush, inviaPush, type Iscrizione } from '../_shared/invio.ts'
import { messaggioPresenza, messaggioSegnalibro } from '../_shared/notifiche.ts'

type Promemoria = Iscrizione & {
  tipo: 'presenza' | 'segnalibro'
  titolo: string
  data_ora: string | null
  giorni: number
  percentuale: number | null
}

// Chiamata una volta al giorno da pg_cron (nessun utente, quindi verify_jwt = false): la protegge il segreto nel Vault.
Deno.serve(async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'Metodo non consentito' }, { status: 405 })
  const segreto = req.headers.get('x-promemoria-segreto')
  if (!segreto) return Response.json({ error: 'Non autorizzato' }, { status: 401 })

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: valido, error: erroreSegreto } = await db.rpc('verifica_segreto_promemoria', { p_segreto: segreto })
  if (erroreSegreto) {
    console.error(erroreSegreto)
    return Response.json({ error: 'Verifica fallita' }, { status: 500 })
  }
  if (!valido) return Response.json({ error: 'Non autorizzato' }, { status: 401 })
  if (!configuraPush()) return Response.json({ error: 'Notifiche non configurate' }, { status: 503 })

  const { data, error } = await db.rpc('promemoria_da_inviare')
  if (error) {
    console.error(error)
    return Response.json({ error: 'Lettura promemoria fallita' }, { status: 500 })
  }

  const esito = await inviaPush(
    db,
    (data as Promemoria[]).map((p) => ({
      iscrizione: p,
      messaggio: p.tipo === 'presenza' ? messaggioPresenza(p.data_ora!, p.giorni) : messaggioSegnalibro(p.titolo, p.percentuale ?? 0),
    })),
  )
  console.log('Promemoria:', esito)
  return Response.json(esito)
})
