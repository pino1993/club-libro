import { createClient } from 'npm:@supabase/supabase-js@2'
import { eGoogleItaliano, eOpenLibraryItaliano, mappaGoogleVolume, mappaOpenLibrary, type GoogleVolume, type LibroTrovato, type OpenLibraryDoc } from '../_shared/libri.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}

async function cercaGoogle(q: string, key: string): Promise<LibroTrovato[]> {
  // country=IT evita l'errore "Cannot determine user location" quando la chiamata parte da un server.
  const base = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=12&printType=books&country=IT&key=${key}`
  const leggi = async (url: string) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) })
    if (!res.ok) throw new Error(`Google Books ${res.status}`)
    return ((await res.json()) as { items?: GoogleVolume[] }).items ?? []
  }
  // Solo edizioni in italiano.
  const volumi = (await leggi(`${base}&langRestrict=it`)).filter(eGoogleItaliano).slice(0, 12)
  return volumi.map(mappaGoogleVolume).filter((l): l is LibroTrovato => l !== null)
}

async function cercaOpenLibrary(q: string): Promise<LibroTrovato[]> {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&lang=ita&limit=20&fields=key,title,author_name,language,number_of_pages_median,cover_i`
  const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'ClubDelLibro/1.0' } })
  if (!res.ok) throw new Error(`Open Library ${res.status}`)
  const data = (await res.json()) as { docs?: OpenLibraryDoc[] }
  return (data.docs ?? [])
    .filter(eOpenLibraryItaliano)
    .slice(0, 12)
    .map(mappaOpenLibrary)
    .filter((l): l is LibroTrovato => l !== null)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Metodo non consentito' }, 405)

  // La chiave anon è un JWT valido: verifichiamo che chi chiama sia un membro attivo, per proteggere la quota dell'API.
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: membro } = await sb.rpc('is_member')
  if (membro !== true) return json({ error: 'Ricerca riservata ai membri del club' }, 403)

  const { q } = (await req.json().catch(() => ({}))) as { q?: unknown }
  if (typeof q !== 'string' || q.trim().length < 2 || q.length > 200) return json({ error: 'Scrivi almeno 2 caratteri' }, 400)

  const key = Deno.env.get('GOOGLE_BOOKS_API_KEY')
  if (key) {
    try {
      const libri = await cercaGoogle(q.trim(), key)
      if (libri.length > 0) return json({ fonte: 'google', libri })
    } catch (e) {
      console.warn('Google Books non disponibile, uso Open Library:', e)
    }
  }

  try {
    return json({ fonte: 'openlibrary', libri: await cercaOpenLibrary(q.trim()) })
  } catch (e) {
    console.error(e)
    return json({ error: 'Servizi di ricerca non raggiungibili: inserisci il libro a mano' }, 502)
  }
})
