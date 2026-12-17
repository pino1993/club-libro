import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Dices, Hourglass, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { useLibroCorrente } from '../hooks/useLibroCorrente'
import { useRealtime } from '../hooks/useRealtime'
import type { Categoria } from '../lib/books'
import type { Database } from '../lib/database.types'
import { messaggioErrore } from '../lib/errori'
import { avvisa } from '../lib/push'
import { supabase } from '../lib/supabase'
import { BookCover } from '../ui/BookCover'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Confetti } from '../ui/Confetti'

type Draw = Database['public']['Tables']['draws']['Row']
type Settings = Database['public']['Tables']['club_settings']['Row']

const nomeCategoria: Record<Categoria, string> = { breve: 'Mese breve', libero: 'Mese libero' }

function useDatiEstrazione() {
  return useQuery({
    queryKey: ['estrazione'],
    queryFn: async () => {
      const [settings, proposte, inAttesa, ultima] = await Promise.all([
        supabase.from('club_settings').select('*').single(),
        supabase
          .from('books')
          .select('*, proponente:profiles!books_proposto_da_fkey(nome, stato)')
          .eq('stato', 'proposto')
          .order('created_at'),
        supabase.rpc('membri_in_attesa'),
        supabase.from('draws').select('categoria').eq('forzata', false).order('turno', { ascending: false }).limit(1).maybeSingle(),
      ])
      for (const r of [settings, proposte, inAttesa, ultima]) if (r.error) throw r.error
      return { settings: settings.data!, proposte: proposte.data!, inAttesa: inAttesa.data ?? [], ultimaCategoria: ultima.data?.categoria as Categoria | undefined }
    },
  })
}

/** Stessa regola di conferma_estrazione(): in modalità alternata la categoria è l'opposta dell'ultima estrazione. */
function categoriaDelTurno(s: Settings, ultima?: Categoria): Categoria | null {
  if (s.modalita_estrazione === 'libera') return null
  if (!ultima) return s.categoria_iniziale as Categoria
  return ultima === 'breve' ? 'libero' : 'breve'
}

type Proposta = NonNullable<ReturnType<typeof useDatiEstrazione>['data']>['proposte'][number]

export default function Estrazione() {
  const { isAdmin } = useAuth()
  const queryClient = useQueryClient()
  const { data, isPending } = useDatiEstrazione()
  const { data: libroCorrente } = useLibroCorrente()
  const [rivelazione, setRivelazione] = useState<{ draw: Draw; libri: Proposta[] } | null>(null)
  const rivelazioneRef = useRef(rivelazione)
  const proposteRef = useRef<Proposta[]>([])
  useEffect(() => {
    proposteRef.current = data?.proposte ?? []
  }, [data])

  // La stessa estrazione arriva sia dalla risposta RPC sia da Realtime: la si mostra una volta sola.
  async function rivela(draw: Draw) {
    if (rivelazioneRef.current?.draw.id === draw.id) return
    rivelazioneRef.current = { draw, libri: [] }
    let libri = proposteRef.current.filter((p) => draw.candidati.includes(p.id))
    // Via Realtime l'aggiornamento di books può arrivare prima del draw: la cache non ha più il vincitore.
    if (libri.length < draw.candidati.length) {
      const { data: daServer } = await supabase
        .from('books')
        .select('*, proponente:profiles!books_proposto_da_fkey(nome, stato)')
        .in('id', draw.candidati)
      if (daServer) libri = daServer
    }
    rivelazioneRef.current = { draw, libri }
    setRivelazione(rivelazioneRef.current)
  }

  useRealtime('estrazione', ['books', 'club_settings'], [['estrazione'], ['libro-corrente']])

  // Gli altri membri vedono l'estrazione in diretta: il nuovo turno arriva via Realtime.
  useEffect(() => {
    const canale = supabase
      .channel('rt-draws')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'draws' }, ({ new: draw }) => rivela(draw as Draw))
      .subscribe()
    return () => {
      supabase.removeChannel(canale)
    }
  }, [])

  const estrai = useMutation({
    mutationFn: async () => {
      const { data: draw, error } = await supabase.rpc('conferma_estrazione')
      if (error) throw error
      return draw
    },
    onSuccess: (draw) => {
      avvisa('estrazione')
      return rivela(draw)
    },
  })

  const forza = useMutation({
    mutationFn: async (bookId: string) => {
      const { data: draw, error } = await supabase.rpc('forza_libro_del_mese', { p_book_id: bookId })
      if (error) throw error
      return draw
    },
    onSuccess: (draw) => {
      avvisa('estrazione')
      return rivela(draw)
    },
  })

  function fineRivelazione() {
    queryClient.invalidateQueries({ queryKey: ['estrazione'] })
    queryClient.invalidateQueries({ queryKey: ['libro-corrente'] })
    queryClient.invalidateQueries({ queryKey: ['proposte'] })
    queryClient.invalidateQueries({ queryKey: ['turni-attesa'] })
  }

  if (rivelazione) return <Rivelazione {...rivelazione} onFine={fineRivelazione} />
  if (isPending || !data) return <Card className="h-56 animate-pulse" />

  const { settings, proposte, inAttesa, ultimaCategoria } = data
  const categoria = categoriaDelTurno(settings, ultimaCategoria)

  const stato = (p: Proposta) => {
    const i = inAttesa.indexOf(p.proposto_da)
    if (i !== -1) return { inGara: false, nota: `in pausa ancora ${settings.turni_attesa - i} ${settings.turni_attesa - i === 1 ? 'turno' : 'turni'}` }
    if (p.proponente?.stato !== 'attivo') return { inGara: false, nota: 'membro non attivo' }
    if (categoria && p.categoria !== categoria) return { inGara: false, nota: 'non in gara questo turno' }
    return { inGara: true, nota: nomeCategoria[p.categoria as Categoria] }
  }
  const inGara = proposte.filter((p) => stato(p).inGara)

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">Estrazione</h1>
        <p className="text-sm text-ink-muted">
          {settings.modalita_estrazione === 'libera'
            ? 'Modalità libera: tutti i libri proposti sono in gara.'
            : `Modalità alternata: questo turno tocca al ${nomeCategoria[categoria!].toLowerCase()}.`}
        </p>
      </header>

      {libroCorrente ? (
        <Card className="flex flex-col gap-3 text-center">
          <p className="font-serif text-lg">
            Stiamo leggendo <strong>{libroCorrente.titolo}</strong>.
          </p>
          <p className="text-sm text-ink-muted">La prossima estrazione si apre quando l'admin chiude il libro dopo l'incontro.</p>
          <Link to="/incontro" className="font-semibold text-wine underline-offset-4 hover:underline">
            Vai all'incontro →
          </Link>
        </Card>
      ) : (
        isAdmin && (
          <Card className="flex flex-col gap-3">
            <p className="text-sm">
              <strong>{inGara.length}</strong> {inGara.length === 1 ? 'libro in gara' : 'libri in gara'}. Il sorteggio avviene sul server ed è
              definitivo.
            </p>
            {estrai.isError && <Errore testo={messaggioErrore(estrai.error)} />}
            <Button
              disabled={estrai.isPending || inGara.length === 0}
              onClick={() => confirm('Confermi l\'estrazione ufficiale? Non si potrà annullare.') && estrai.mutate()}
            >
              <Dices size={18} aria-hidden /> Conferma estrazione ufficiale
            </Button>
          </Card>
        )
      )}

      <section aria-label="Scaffale dei candidati" className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold tracking-widest text-ink-muted uppercase">Sullo scaffale · {proposte.length}</h2>
        {proposte.length === 0 && <p className="text-sm text-ink-muted">Nessuna proposta, per ora.</p>}
        <ul className="grid grid-cols-3 gap-x-3 gap-y-5">
          {proposte.map((p) => {
            const s = stato(p)
            return (
              <li key={p.id} className={`flex flex-col items-center gap-1.5 text-center ${s.inGara ? '' : 'opacity-45 grayscale'}`}>
                <BookCover titolo={p.titolo} autore={p.autore} src={p.copertina_url} />
                <p className="line-clamp-2 text-xs font-medium">{p.titolo}</p>
                <p className="flex items-center gap-1 text-[11px] text-ink-muted">
                  {!s.inGara && s.nota.startsWith('in pausa') && <Hourglass size={11} aria-hidden />}
                  {s.inGara ? `di ${p.proponente?.nome.split(' ')[0]}` : s.nota}
                </p>
              </li>
            )
          })}
        </ul>
      </section>

      {isAdmin && !libroCorrente && (
        <AdminEstrazione settings={settings} proposte={proposte} onForza={(id) => forza.mutate(id)} forzaPending={forza.isPending} errore={forza.error} />
      )}
    </div>
  )
}

function AdminEstrazione({
  settings,
  proposte,
  onForza,
  forzaPending,
  errore,
}: {
  settings: Settings
  proposte: Proposta[]
  onForza: (id: string) => void
  forzaPending: boolean
  errore: Error | null
}) {
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const [bozza, setBozza] = useState({
    modalita_estrazione: settings.modalita_estrazione,
    categoria_iniziale: settings.categoria_iniziale,
    turni_attesa: String(settings.turni_attesa),
  })
  const [forzato, setForzato] = useState('')

  const salva = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('club_settings')
        .update({ ...bozza, turni_attesa: Number(bozza.turni_attesa), updated_by: profile!.id })
        .eq('id', 1)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['estrazione'] }),
  })

  function onSalva(e: FormEvent) {
    e.preventDefault()
    salva.mutate()
  }

  const campo = 'min-h-11 rounded-xl border border-line bg-surface px-3 text-base'

  return (
    <section className="flex flex-col gap-4 border-t border-line pt-6">
      <h2 className="text-sm font-semibold tracking-widest text-ink-muted uppercase">Amministrazione</h2>

      <Card>
        <form onSubmit={onSalva} className="flex flex-col gap-4">
          <h3 className="text-lg font-semibold">Regole dell'estrazione</h3>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Modalità
            <select
              className={campo}
              value={bozza.modalita_estrazione}
              onChange={(e) => setBozza({ ...bozza, modalita_estrazione: e.target.value })}
            >
              <option value="libera">Libera: tutti i libri in gara</option>
              <option value="alternata">Alternata: mese breve e mese libero</option>
            </select>
          </label>
          {bozza.modalita_estrazione === 'alternata' && (
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Si comincia con
              <select className={campo} value={bozza.categoria_iniziale} onChange={(e) => setBozza({ ...bozza, categoria_iniziale: e.target.value })}>
                <option value="breve">Mese breve</option>
                <option value="libero">Mese libero</option>
              </select>
            </label>
          )}
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Turni di pausa per chi vince
            <input
              className={campo}
              type="number"
              inputMode="numeric"
              min={0}
              max={24}
              required
              value={bozza.turni_attesa}
              onChange={(e) => setBozza({ ...bozza, turni_attesa: e.target.value })}
            />
          </label>
          {salva.isError && <Errore testo={messaggioErrore(salva.error)} />}
          {salva.isSuccess && <p className="text-sm text-library">Regole salvate.</p>}
          <Button type="submit" variant="secondary" disabled={salva.isPending}>
            Salva regole
          </Button>
        </form>
      </Card>

      <Card className="flex flex-col gap-3">
        <h3 className="text-lg font-semibold">Forza il libro del mese</h3>
        <p className="text-sm text-ink-muted">Per una lettura speciale fuori sorteggio: non conta per i turni di pausa né per l'alternanza.</p>
        <select className={campo} value={forzato} onChange={(e) => setForzato(e.target.value)} aria-label="Libro da forzare">
          <option value="">Scegli un libro…</option>
          {proposte.map((p) => (
            <option key={p.id} value={p.id}>
              {p.titolo} · {p.proponente?.nome}
            </option>
          ))}
        </select>
        {errore && <Errore testo={messaggioErrore(errore)} />}
        <Button
          variant="secondary"
          disabled={!forzato || forzaPending}
          onClick={() => confirm('Forzare questo libro come libro del mese?') && onForza(forzato)}
        >
          Forza libro
        </Button>
      </Card>
    </section>
  )
}

/** Scorre i candidati rallentando fino al vincitore già deciso dal server, poi mostra il risultato. */
function Rivelazione({ draw, libri, onFine }: { draw: Draw; libri: Proposta[]; onFine: () => void }) {
  const vincitore = libri.find((l) => l.id === draw.book_id)
  const ridotto = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const senzaGiro = draw.forzata || ridotto || libri.length < 2
  const [indice, setIndice] = useState(0)
  const [finito, setFinito] = useState(senzaGiro)

  useEffect(() => {
    if (senzaGiro) {
      onFine()
      return
    }
    const arrivo = libri.findIndex((l) => l.id === draw.book_id)
    // Almeno 3 giri completi e ~4 secondi totali, con passi sempre più lenti.
    const passi = libri.length * 3 + arrivo
    let t = 0
    const timers: ReturnType<typeof setTimeout>[] = []
    for (let i = 1; i <= passi; i++) {
      t += 40 + 260 * (i / passi) ** 3
      timers.push(setTimeout(() => setIndice(i % libri.length), t))
    }
    timers.push(
      setTimeout(() => {
        setFinito(true)
        onFine()
      }, t + 500),
    )
    return () => timers.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const mostrato = finito ? vincitore : libri[indice]

  return (
    <div className="flex flex-col items-center gap-6 pt-6 text-center">
      {finito && <Confetti />}
      <p className="text-xs font-semibold tracking-widest text-gold uppercase">
        {draw.forzata ? 'Lettura speciale' : finito ? 'Il libro del mese è…' : 'Estrazione in corso…'}
      </p>
      {mostrato ? (
        <div className={finito ? 'animate-[pulse_1.2s_ease-out_1]' : ''}>
          <BookCover titolo={mostrato.titolo} autore={mostrato.autore} src={mostrato.copertina_url} size="lg" />
        </div>
      ) : (
        <div className="grid aspect-[2/3] w-36 place-items-center rounded-md bg-line">
          <Sparkles className="text-gold" />
        </div>
      )}
      <div className="min-h-16" aria-live="polite">
        {finito && (
          <>
            <h1 className="text-2xl font-semibold">{vincitore?.titolo ?? 'Nuovo libro del mese'}</h1>
            {vincitore && (
              <p className="text-sm text-ink-muted">
                {vincitore.autore} · proposto da {vincitore.proponente?.nome}
              </p>
            )}
          </>
        )}
      </div>
      {finito && (
        <Link to="/" className="font-semibold text-wine underline-offset-4 hover:underline">
          Vai al libro del mese →
        </Link>
      )}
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
