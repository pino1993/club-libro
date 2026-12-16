// Condiviso tra Edge Function (Deno) e app (Vite): nessun import, solo TypeScript puro.

export interface LibroTrovato {
  titolo: string
  autore: string
  pagine: number | null
  copertinaUrl: string | null
  googleBooksId: string | null
  openLibraryId: string | null
}

export interface GoogleVolume {
  id: string
  volumeInfo?: {
    title?: string
    subtitle?: string
    language?: string
    authors?: string[]
    pageCount?: number
    imageLinks?: { thumbnail?: string; smallThumbnail?: string }
  }
}

export interface OpenLibraryDoc {
  key?: string
  title?: string
  author_name?: string[]
  language?: string[]
  number_of_pages_median?: number
  cover_i?: number
}

/** Porta in cima i risultati in italiano mantenendo l'ordine di rilevanza (sort stabile). */
export function italianoPrima<T>(items: T[], eItaliano: (item: T) => boolean): T[] {
  return [...items].sort((a, b) => Number(eItaliano(b)) - Number(eItaliano(a)))
}

export const eGoogleItaliano = (v: GoogleVolume) => v.volumeInfo?.language === 'it'
export const eOpenLibraryItaliano = (d: OpenLibraryDoc) => d.language?.includes('ita') ?? false

const AUTORE_IGNOTO = 'Autore sconosciuto'

function pagineValide(n: number | undefined) {
  return n && n > 0 ? Math.round(n) : null
}

export function mappaGoogleVolume(v: GoogleVolume): LibroTrovato | null {
  const info = v.volumeInfo
  if (!info?.title) return null
  const img = info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail ?? null
  return {
    titolo: info.subtitle ? `${info.title}: ${info.subtitle}` : info.title,
    autore: info.authors?.join(', ') || AUTORE_IGNOTO,
    pagine: pagineValide(info.pageCount),
    // Google restituisce http (mixed content nella PWA) e uno zoom basso: forziamo https e una risoluzione migliore.
    copertinaUrl: img ? img.replace(/^http:/, 'https:').replace('&zoom=5', '&zoom=1') : null,
    googleBooksId: v.id,
    openLibraryId: null,
  }
}

export function mappaOpenLibrary(d: OpenLibraryDoc): LibroTrovato | null {
  if (!d.title || !d.key) return null
  return {
    titolo: d.title,
    autore: d.author_name?.slice(0, 3).join(', ') || AUTORE_IGNOTO,
    pagine: pagineValide(d.number_of_pages_median),
    copertinaUrl: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
    googleBooksId: null,
    openLibraryId: d.key.replace('/works/', ''),
  }
}
