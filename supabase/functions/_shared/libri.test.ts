import { describe, expect, it } from 'vitest'
import { eOpenLibraryItaliano, italianoPrima, mappaGoogleVolume, mappaOpenLibrary } from './libri.ts'

describe('italianoPrima', () => {
  it('mette gli italiani in cima mantenendo l\'ordine relativo', () => {
    const docs = [
      { title: 'A', language: ['fin'] },
      { title: 'B', language: ['eng', 'ita'] },
      { title: 'C' },
      { title: 'D', language: ['ita'] },
    ]
    expect(italianoPrima(docs, eOpenLibraryItaliano).map((d) => d.title)).toEqual(['B', 'D', 'A', 'C'])
  })
})

describe('mappaGoogleVolume', () => {
  it('normalizza titolo, autori, pagine e copertina https', () => {
    expect(
      mappaGoogleVolume({
        id: 'abc',
        volumeInfo: {
          title: 'Il nome della rosa',
          authors: ['Umberto Eco'],
          pageCount: 503,
          imageLinks: { thumbnail: 'http://books.google.com/x?id=abc&zoom=5' },
        },
      }),
    ).toEqual({
      titolo: 'Il nome della rosa',
      autore: 'Umberto Eco',
      pagine: 503,
      copertinaUrl: 'https://books.google.com/x?id=abc&zoom=1',
      googleBooksId: 'abc',
      openLibraryId: null,
    })
  })

  it('scarta volumi senza titolo e gestisce dati mancanti', () => {
    expect(mappaGoogleVolume({ id: 'x' })).toBeNull()
    expect(mappaGoogleVolume({ id: 'y', volumeInfo: { title: 'T', pageCount: 0 } })).toMatchObject({
      autore: 'Autore sconosciuto',
      pagine: null,
      copertinaUrl: null,
    })
  })
})

describe('mappaOpenLibrary', () => {
  it('costruisce copertina e id opera, arrotonda la mediana delle pagine', () => {
    expect(
      mappaOpenLibrary({ key: '/works/OL1W', title: 'Seta', author_name: ['Alessandro Baricco'], number_of_pages_median: 99.5, cover_i: 42 }),
    ).toEqual({
      titolo: 'Seta',
      autore: 'Alessandro Baricco',
      pagine: 100,
      copertinaUrl: 'https://covers.openlibrary.org/b/id/42-M.jpg',
      googleBooksId: null,
      openLibraryId: 'OL1W',
    })
  })

  it('scarta documenti senza titolo o chiave', () => {
    expect(mappaOpenLibrary({ title: 'Senza chiave' })).toBeNull()
  })
})
