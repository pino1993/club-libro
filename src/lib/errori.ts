/** Traduce gli errori di Supabase/Postgres in messaggi comprensibili per i membri del club. */
export function messaggioErrore(err: unknown): string {
  const e = err as { code?: string; message?: string; status?: number } | null
  const msg = e?.message ?? ''

  if (e?.code === '23505') return 'Hai già una proposta in questa categoria: ritirala prima di proporne un\'altra.'
  if (e?.code === '23514' && msg.includes('breve')) return 'Un libro "breve" deve avere al massimo 250 pagine.'
  if (e?.code === '23514') return 'Controlla i dati inseriti: qualche campo non è valido.'
  if (e?.code === '42501') return 'Non hai i permessi per farlo (o sei in pausa dalle proposte).'
  if (/token has expired|invalid/i.test(msg) && /otp|token/i.test(msg)) return 'Codice errato o scaduto: richiedine uno nuovo.'
  if (/rate limit|security purposes/i.test(msg)) return 'Hai fatto troppe richieste: aspetta un minuto e riprova.'
  if (/fetch|network/i.test(msg)) return 'Connessione assente: controlla la rete e riprova.'
  if (e?.code === 'P0001' || e?.code === 'P0002') return msg
  // Errori con un testo già scritto per l'utente (es. src/lib/push.ts).
  if (err instanceof Error && err.name === 'AvvisoUtente') return msg
  return 'Qualcosa è andato storto. Riprova tra poco.'
}
