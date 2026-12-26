import { describe, expect, it } from 'vitest'
import { creaIcs, linkGoogleCalendar, type EventoIncontro } from './calendario'

const evento: EventoIncontro = {
  id: 'abc',
  dataOra: '2027-01-31T23:00:00+00:00',
  titoloLibro: 'Se questo è un uomo',
  luogo: 'Da Giulia, via Roma 1; 2° piano',
  abbinamento: '',
}

describe('calendario', () => {
  it('usa orari UTC e dura due ore, anche a cavallo del mese', () => {
    const ics = creaIcs(evento)
    expect(ics).toContain('DTSTART:20270131T230000Z\r\n')
    expect(ics).toContain('DTEND:20270201T010000Z\r\n')
    expect(new URL(linkGoogleCalendar(evento)).searchParams.get('dates')).toBe('20270131T230000Z/20270201T010000Z')
  })

  it('protegge virgole, punti e virgola e a capo, e omette i campi vuoti', () => {
    const ics = creaIcs(evento)
    expect(ics).toContain('LOCATION:Da Giulia\\, via Roma 1\\; 2° piano')
    expect(ics).not.toContain('DESCRIPTION')
    expect(creaIcs({ ...evento, abbinamento: 'Tè\ndolcetti' })).toContain('DESCRIPTION:Abbinamento: Tè\\ndolcetti')
  })

  it('spezza le righe lunghe entro 75 byte senza perdere testo', () => {
    const titoloLibro = 'è'.repeat(120)
    const ics = creaIcs({ ...evento, titoloLibro })
    for (const riga of ics.split('\r\n')) expect(new TextEncoder().encode(riga).length).toBeLessThanOrEqual(75)
    expect(ics.replaceAll('\r\n ', '')).toContain(`«${titoloLibro}»`)
  })
})
