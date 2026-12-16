import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Hourglass, PenLine, Plus, Search, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { LibroTrovato } from '../../supabase/functions/_shared/libri.ts'
import { useAuth } from '../auth/useAuth'
import { useTurniAttesa } from '../hooks/useTurniAttesa'
import { categoriePossibili, SOGLIA_BREVE, type Categoria } from '../lib/books'
import { messaggioErrore } from '../lib/errori'
import { supabase } from '../lib/supabase'
import { BookCover } from '../ui/BookCover'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Input } from '../ui/Input'

const etichette: Record<Categoria, { titolo: string; sotto: string }> = {
  breve: { titolo: 'Mese breve', sotto: `fino a ${SOGLIA_BREVE} pagine` },
  libero: { titolo: 'Mese libero', sotto: 'qualsiasi lunghezza' },
}

function useProposte() {
  return useQuery({
    queryKey: ['proposte'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('books')
        .select('*, proponente:profiles!books_proposto_da_fkey(nome)')
        .eq('stato', 'proposto')
        .order('created_at')
      if (error) throw error
      return data
    },
  })
}

export default function Proposte() {
  const { profile } = useAuth()
  const { data: proposte = [], isPending } = useProposte()
  const { data: turniAttesa = 0 } = useTurniAttesa()
  const [slotAperto, setSlotAperto] = useState<Categoria | null>(null)
  const queryClient = useQueryClient()

  const mie = proposte.filter((p) => p.proposto_da === profile?.id)
  const altre = proposte.filter((p) => p.proposto_da !== profile?.id)

  const ritira = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('books').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['proposte'] }),
  })

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">Le tue proposte</h1>
        <p className="text-sm text-ink-muted">Un libro per ogni scaffale: parteciperanno alle prossime estrazioni.</p>
      </header>

      {turniAttesa > 0 && (
        <div role="status" className="flex gap-3 rounded-card border border-gold/40 bg-gold/10 p-4 text-sm">
          <Hourglass size={20} className="shrink-0 text-gold" aria-hidden />
          <p>
            Hai vinto un'estrazione di recente: sei in pausa per{' '}
            <strong>{turniAttesa === 1 ? 'un altro turno' : `altri ${turniAttesa} turni`}</strong>. Le tue proposte non
            partecipano finché la pausa non finisce.
          </p>
        </div>
      )}

      <section aria-label="Il tuo scaffale" className="grid grid-cols-2">
        {(['breve', 'libero'] as const).map((cat, i) => {
          const libro = mie.find((p) => p.categoria === cat)
          return (
            <div key={cat} className="flex flex-col items-center text-center">
              <div className="mb-3 px-2">
                <p className="font-serif font-semibold">{etichette[cat].titolo}</p>
                <p className="text-xs text-ink-muted">{etichette[cat].sotto}</p>
              </div>
              <div className="flex h-54 items-end justify-center">
                {libro ? (
                  <BookCover titolo={libro.titolo} autore={libro.autore} src={libro.copertina_url} size="lg" />
                ) : (
                  <button
                    onClick={() => setSlotAperto(cat)}
                    disabled={isPending || turniAttesa > 0}
                    className="flex aspect-[2/3] w-36 flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-line text-ink-muted transition hover:border-wine hover:text-wine disabled:pointer-events-none disabled:opacity-50"
                  >
                    <Plus size={28} aria-hidden />
                    <span className="text-sm font-medium">Proponi</span>
                  </button>
                )}
              </div>
              {/* Le due metà formano un'unica mensola di legno sotto i libri */}
              <div
                aria-hidden
                className={`h-2.5 w-full bg-gradient-to-b from-[#8A6A4A] to-[#5E4630] shadow-book ${i === 0 ? 'rounded-l-full' : 'rounded-r-full'}`}
              />
              {libro && (
                <div className="mt-3 flex flex-col items-center gap-1 px-2">
                  <p className="line-clamp-2 text-sm font-medium">{libro.titolo}</p>
                  <Button
                    variant="ghost"
                    disabled={ritira.isPending}
                    onClick={() => confirm(`Ritirare "${libro.titolo}"?`) && ritira.mutate(libro.id)}
                  >
                    Ritira
                  </Button>
                </div>
              )}
            </div>
          )
        })}
      </section>

      {ritira.isError && <Errore testo={messaggioErrore(ritira.error)} />}

      {slotAperto && <NuovaProposta categoria={slotAperto} onClose={() => setSlotAperto(null)} />}

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold tracking-widest text-ink-muted uppercase">Proposte del club · {altre.length}</h2>
        {altre.length === 0 && !isPending && <p className="text-sm text-ink-muted">Nessun altro ha ancora proposto.</p>}
        <ul className="flex flex-col gap-3">
          {altre.map((p) => (
            <li key={p.id} className="flex items-center gap-3">
              <BookCover titolo={p.titolo} src={p.copertina_url} size="sm" />
              <div className="min-w-0">
                <p className="truncate font-medium">{p.titolo}</p>
                <p className="truncate text-xs text-ink-muted">
                  {p.autore} · {etichette[p.categoria as Categoria].titolo} · di {p.proponente?.nome}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function Errore({ testo }: { testo: string }) {
  return (
    <p role="alert" className="rounded-xl bg-wine/10 px-4 py-3 text-sm text-wine">
      {testo}
    </p>
  )
}

type Bozza = Pick<LibroTrovato, 'titolo' | 'autore' | 'copertinaUrl' | 'googleBooksId' | 'openLibraryId'> & { pagine: string }

const bozzaVuota: Bozza = { titolo: '', autore: '', pagine: '', copertinaUrl: null, googleBooksId: null, openLibraryId: null }

function NuovaProposta({ categoria, onClose }: { categoria: Categoria; onClose: () => void }) {
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const [q, setQ] = useState('')
  const [bozza, setBozza] = useState<Bozza | null>(null)

  const cerca = useMutation({
    mutationFn: async (testo: string) => {
      const { data, error } = await supabase.functions.invoke<{ libri: LibroTrovato[] }>('cerca-libri', { body: { q: testo } })
      if (error) throw error
      return data?.libri ?? []
    },
  })

  const salva = useMutation({
    mutationFn: async (b: Bozza) => {
      const { error } = await supabase.from('books').insert({
        titolo: b.titolo.trim(),
        autore: b.autore.trim(),
        pagine: Number(b.pagine),
        copertina_url: b.copertinaUrl,
        google_books_id: b.googleBooksId,
        open_library_id: b.openLibraryId,
        categoria,
        proposto_da: profile!.id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['proposte'] })
      onClose()
    },
  })

  function onCerca(e: FormEvent) {
    e.preventDefault()
    if (q.trim().length >= 2) cerca.mutate(q.trim())
  }

  function onSalva(e: FormEvent) {
    e.preventDefault()
    if (bozza) salva.mutate(bozza)
  }

  const pagine = bozza ? Number(bozza.pagine) || null : null
  const troppoLungo = categoria === 'breve' && pagine != null && !categoriePossibili(pagine).includes('breve')

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Proponi per il {etichette[categoria].titolo.toLowerCase()}</h2>
        <button onClick={onClose} aria-label="Chiudi" className="grid size-9 place-items-center rounded-full text-ink-muted hover:bg-line/50">
          <X size={18} />
        </button>
      </div>

      {!bozza ? (
        <>
          <form onSubmit={onCerca} className="flex items-end gap-2" role="search">
            <Input label="Titolo o autore" name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="es. Seta Baricco" className="w-full" />
            <Button type="submit" aria-label="Cerca" disabled={cerca.isPending || q.trim().length < 2}>
              <Search size={18} />
            </Button>
          </form>

          {cerca.isPending && <p className="text-sm text-ink-muted">Cerco tra gli scaffali…</p>}
          {cerca.isError && <Errore testo="Ricerca non disponibile: inserisci il libro a mano." />}
          {cerca.data?.length === 0 && <p className="text-sm text-ink-muted">Nessun risultato. Prova con altre parole o inseriscilo a mano.</p>}

          <ul className="flex flex-col gap-2">
            {cerca.data?.map((l) => {
              const nonBreve = categoria === 'breve' && l.pagine != null && l.pagine > SOGLIA_BREVE
              return (
                <li key={l.googleBooksId ?? l.openLibraryId}>
                  <button
                    disabled={nonBreve}
                    onClick={() => setBozza({ ...l, pagine: l.pagine?.toString() ?? '' })}
                    className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-paper disabled:opacity-45"
                  >
                    <BookCover titolo={l.titolo} src={l.copertinaUrl} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{l.titolo}</span>
                      <span className="block truncate text-xs text-ink-muted">{l.autore}</span>
                      <span className="block text-xs text-ink-muted">
                        {l.pagine ? `${l.pagine} pagine` : 'pagine da indicare'}
                        {nonBreve && ' · troppo lungo per il mese breve'}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>

          <Button variant="secondary" onClick={() => setBozza({ ...bozzaVuota, titolo: q.trim() })}>
            <PenLine size={16} aria-hidden /> Inserisci a mano
          </Button>
        </>
      ) : (
        <form onSubmit={onSalva} className="flex flex-col gap-4">
          <div className="flex gap-4">
            <BookCover titolo={bozza.titolo || 'Nuovo libro'} autore={bozza.autore} src={bozza.copertinaUrl} />
            <div className="flex flex-1 flex-col gap-3">
              <Input label="Titolo" name="titolo" required maxLength={200} value={bozza.titolo} onChange={(e) => setBozza({ ...bozza, titolo: e.target.value })} />
              <Input label="Autore" name="autore" required maxLength={200} value={bozza.autore} onChange={(e) => setBozza({ ...bozza, autore: e.target.value })} />
            </div>
          </div>
          <Input
            label="Pagine"
            name="pagine"
            type="number"
            inputMode="numeric"
            min={1}
            max={categoria === 'breve' ? SOGLIA_BREVE : 5000}
            required
            value={bozza.pagine}
            onChange={(e) => setBozza({ ...bozza, pagine: e.target.value })}
          />
          {troppoLungo && <Errore testo={`Per il mese breve servono al massimo ${SOGLIA_BREVE} pagine.`} />}
          {salva.isError && <Errore testo={messaggioErrore(salva.error)} />}
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={() => setBozza(null)}>
              Indietro
            </Button>
            <Button type="submit" className="flex-1" disabled={salva.isPending || troppoLungo}>
              Proponi
            </Button>
          </div>
        </form>
      )}
    </Card>
  )
}
