import { describe, expect, it } from 'vitest'
import { categoriePossibili } from './books'

describe('categoriePossibili', () => {
  it('ammette "breve" fino a 250 pagine incluse', () => {
    expect(categoriePossibili(250)).toEqual(['breve', 'libero'])
    expect(categoriePossibili(251)).toEqual(['libero'])
  })

  it('senza pagine note il libro può essere solo "libero"', () => {
    expect(categoriePossibili(null)).toEqual(['libero'])
    expect(categoriePossibili(0)).toEqual(['libero'])
  })
})
