import { describe, expect, it } from 'vitest'
import { aCapo, limitaRighe } from './cartolina'

// Misura finta: ogni carattere è largo 1.
const misura = (s: string) => s.length

describe('aCapo', () => {
  it('va a capo tra le parole senza superare la larghezza', () => {
    expect(aCapo('uno due tre quattro', 7, misura)).toEqual(['uno due', 'tre', 'quattro'])
  })

  it('rispetta gli a capo scritti e lascia intera una parola troppo lunga', () => {
    expect(aCapo('ciao\nlunghissima', 5, misura)).toEqual(['ciao', 'lunghissima'])
  })
})

describe('limitaRighe', () => {
  it("taglia con i puntini sull'ultima parola intera", () => {
    expect(limitaRighe(['a b', 'c d', 'e f'], 2)).toEqual(['a b', 'c…'])
    expect(limitaRighe(['a', 'b'], 2)).toEqual(['a', 'b'])
  })
})
