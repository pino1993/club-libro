// Testi delle notifiche push: condivisi tra l'Edge Function `notifica` e i test (vitest).

export type Messaggio = { titolo: string; testo: string; url: string; tag: string }

export function formattaData(iso: string): string {
  const d = new Date(iso)
  const giorno = d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Rome' })
  const ora = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' })
  return `${giorno}, ore ${ora}`
}

export function messaggioEstrazione(titolo: string, autore: string): Messaggio {
  return { titolo: '📚 Abbiamo il libro del mese!', testo: `«${titolo}» di ${autore}. Buona lettura!`, url: '/', tag: 'estrazione' }
}

export function messaggioIncontro(dataOra: string, luogo: string, modificato: boolean): Messaggio {
  const dove = luogo.trim() ? ` · ${luogo.trim()}` : ''
  return {
    titolo: modificato ? '✏️ Incontro aggiornato' : '🗓️ Incontro fissato',
    testo: `${formattaData(dataOra)}${dove}. Fai sapere se ci sei!`,
    url: '/incontro',
    tag: 'incontro',
  }
}

export function messaggioFase(fase: string, titolo: string): Messaggio | null {
  if (fase === 'voto_freddo') {
    return { titolo: '⭐ Si vota a freddo', testo: `Quanto ti è piaciuto «${titolo}»? Dai il tuo primo voto.`, url: '/incontro', tag: 'fase' }
  }
  if (fase === 'voto_finale') {
    return { titolo: '⭐ Voto finale aperto', testo: `Dopo la chiacchierata: il tuo voto definitivo su «${titolo}».`, url: '/incontro', tag: 'fase' }
  }
  return null
}

export function messaggioPresenza(dataOra: string, giorni: number): Messaggio {
  const quando = giorni === 1 ? 'domani' : `tra ${giorni} giorni`
  return {
    titolo: `🗓️ L'incontro è ${quando}: ci sarai?`,
    testo: `${formattaData(dataOra)}. Rispondi «Ci sono» o «Non ci sono».`,
    url: '/incontro',
    tag: 'presenza',
  }
}

export function messaggioSegnalibro(titolo: string, percentuale: number): Messaggio {
  const testo = percentuale > 0 ? `Eri al ${percentuale}% di «${titolo}». Aggiorna il segnalibro!` : `Hai iniziato «${titolo}»? Sposta il segnalibro!`
  return { titolo: '🔖 A che punto sei?', testo, url: '/', tag: 'segnalibro' }
}

export function messaggioNuovoSocio(nome: string): Messaggio {
  return { titolo: '👋 Nuovo socio in attesa', testo: `${nome} vuole entrare nel club.`, url: '/admin/membri', tag: 'nuovo-socio' }
}
