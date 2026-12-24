import { describe, expect, it } from 'vitest'
import { formattaData, messaggioFase, messaggioIncontro, messaggioPresenza, messaggioSegnalibro } from './notifiche.ts'

describe('formattaData', () => {
  it("usa l'ora italiana, anche con l'ora legale", () => {
    expect(formattaData('2027-01-14T20:00:00Z')).toBe('giovedì 14 gennaio, ore 21:00')
    expect(formattaData('2027-07-15T19:30:00Z')).toBe('giovedì 15 luglio, ore 21:30')
  })
})

describe('messaggioIncontro', () => {
  it('omette il luogo se vuoto e distingue la modifica', () => {
    const m = messaggioIncontro('2027-01-14T20:00:00Z', '  ', true)
    expect(m.titolo).toContain('aggiornato')
    expect(m.testo).toBe('giovedì 14 gennaio, ore 21:00. Fai sapere se ci sei!')
  })
})

describe('promemoria', () => {
  it("dice «domani» il giorno prima dell'incontro", () => {
    expect(messaggioPresenza('2027-01-14T20:00:00Z', 1).titolo).toContain('domani')
    expect(messaggioPresenza('2027-01-14T20:00:00Z', 3).titolo).toContain('tra 3 giorni')
  })

  it('distingue chi non ha ancora spostato il segnalibro', () => {
    expect(messaggioSegnalibro('X', 0).testo).toContain('Hai iniziato')
    expect(messaggioSegnalibro('X', 40).testo).toContain('40%')
  })
})

describe('messaggioFase', () => {
  it('notifica solo le fasi di voto', () => {
    expect(messaggioFase('voto_freddo', 'X')?.url).toBe('/incontro')
    expect(messaggioFase('voto_finale', 'X')).not.toBeNull()
    expect(messaggioFase('concluso', 'X')).toBeNull()
  })
})
