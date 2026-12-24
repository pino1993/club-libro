import { describe, expect, it } from 'vitest'
import { paginaCorrente, percentualeDaPagina } from './segnalibro'

describe('percentualeDaPagina', () => {
  it("arriva a 100 solo all'ultima pagina", () => {
    expect(percentualeDaPagina(299, 300)).toBe(99)
    expect(percentualeDaPagina(300, 300)).toBe(100)
  })
})

describe('paginaCorrente', () => {
  it('usa la pagina salvata se concorda con la percentuale', () => {
    expect(paginaCorrente({ pagina: 37, percentuale: 26 }, 140)).toBe(37)
  })

  it('la ricava dalla percentuale se manca o è superata', () => {
    expect(paginaCorrente({ pagina: null, percentuale: 45 }, 130)).toBe(59)
    expect(paginaCorrente({ pagina: 37, percentuale: 50 }, 140)).toBe(70)
    expect(paginaCorrente(undefined, 140)).toBe(0)
  })
})
