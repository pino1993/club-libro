export type EventoIncontro = {
  id: string
  dataOra: string
  titoloLibro: string
  luogo: string
  abbinamento: string
}

// L'incontro non ha un orario di fine: nel calendario occupa due ore.
const DURATA_MS = 2 * 60 * 60 * 1000

const inUtc = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '')

function dettagli(e: EventoIncontro) {
  const inizio = new Date(e.dataOra)
  return {
    inizio: inUtc(inizio),
    fine: inUtc(new Date(inizio.getTime() + DURATA_MS)),
    titolo: `Club del Libro: «${e.titoloLibro}»`,
    note: e.abbinamento ? `Abbinamento: ${e.abbinamento}` : '',
  }
}

export function linkGoogleCalendar(e: EventoIncontro): string {
  const d = dettagli(e)
  const parametri = new URLSearchParams({ action: 'TEMPLATE', text: d.titolo, dates: `${d.inizio}/${d.fine}`, location: e.luogo, details: d.note })
  return `https://calendar.google.com/calendar/render?${parametri}`
}

const testoIcs = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')

/** RFC 5545: righe di massimo 75 byte, le successive iniziano con uno spazio. */
function piega(riga: string): string {
  const codifica = new TextEncoder()
  let risultato = ''
  let byte = 0
  for (const carattere of riga) {
    const peso = codifica.encode(carattere).length
    if (byte + peso > 75) {
      risultato += '\r\n '
      byte = 1
    }
    risultato += carattere
    byte += peso
  }
  return risultato
}

export function creaIcs(e: EventoIncontro, adesso = new Date()): string {
  const d = dettagli(e)
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Club del Libro//IT',
    'BEGIN:VEVENT',
    `UID:${e.id}@club-del-libro`,
    `DTSTAMP:${inUtc(adesso)}`,
    `DTSTART:${d.inizio}`,
    `DTEND:${d.fine}`,
    `SUMMARY:${testoIcs(d.titolo)}`,
    ...(e.luogo ? [`LOCATION:${testoIcs(e.luogo)}`] : []),
    ...(d.note ? [`DESCRIPTION:${testoIcs(d.note)}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(piega)
    .join('\r\n')
}

export function scaricaIcs(e: EventoIncontro) {
  const url = URL.createObjectURL(new Blob([creaIcs(e)], { type: 'text/calendar;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: 'incontro-club-del-libro.ics' })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
