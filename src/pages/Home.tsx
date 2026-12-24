import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, MapPin, Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { useLibroCorrente } from '../hooks/useLibroCorrente'
import { useRealtime } from '../hooks/useRealtime'
import { formatoData } from '../lib/date'
import { messaggioErrore } from '../lib/errori'
import { paginaCorrente, percentualeDaPagina } from '../lib/segnalibro'
import { supabase } from '../lib/supabase'
import { Avatar } from '../ui/Avatar'
import { BookCover } from '../ui/BookCover'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'

export default function Home() {
  const { profile } = useAuth()
  const { data: libro, isPending } = useLibroCorrente()
  useRealtime('home', ['books', 'meetings', 'reading_progress'], [['libro-corrente'], ['avanzamento']])

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold">Ciao {profile?.nome.split(' ')[0]}</h1>

      {isPending ? (
        <Card className="h-56 animate-pulse" />
      ) : libro ? (
        <>
          <Card className="flex gap-4">
            <BookCover titolo={libro.titolo} autore={libro.autore} src={libro.copertina_url} size="lg" />
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold tracking-widest text-gold uppercase">Libro del mese</p>
              <h2 className="text-xl leading-tight font-semibold">{libro.titolo}</h2>
              <p className="text-sm text-ink-muted">
                {libro.autore} · {libro.pagine} pagine
              </p>
              <p className="mt-auto text-xs text-ink-muted">Proposto da {libro.proponente?.nome}</p>
            </div>
          </Card>

          {libro.incontro ? (
            <Link to="/incontro" className="block">
              <Card className="flex flex-col gap-2 border-gold/40 bg-gold/5 transition hover:border-gold">
                <p className="text-xs font-semibold tracking-widest text-gold uppercase">Invito all'incontro</p>
                <p className="flex items-center gap-2 font-serif text-lg first-letter:uppercase">
                  <CalendarDays size={18} className="shrink-0 text-gold" aria-hidden />
                  {formatoData.format(new Date(libro.incontro.data_ora))}
                </p>
                {libro.incontro.luogo && (
                  <p className="flex items-center gap-2 text-sm text-ink-muted">
                    <MapPin size={16} aria-hidden /> {libro.incontro.luogo}
                  </p>
                )}
                <p className="text-sm font-semibold text-wine">Rispondi e vota →</p>
              </Card>
            </Link>
          ) : (
            <p className="text-center text-sm text-ink-muted">La data dell'incontro non è ancora fissata.</p>
          )}

          <Segnalibro bookId={libro.id} pagine={libro.pagine} />
        </>
      ) : (
        <Card className="flex flex-col gap-3 text-center">
          <p className="text-xs font-semibold tracking-widest text-gold uppercase">Libro del mese</p>
          <p className="font-serif text-xl">Lo scaffale aspetta la prossima estrazione.</p>
          <Link to="/estrazione" className="font-semibold text-wine underline-offset-4 hover:underline">
            Guarda chi è in gara →
          </Link>
          <Link to="/proposte" className="text-sm text-ink-muted underline-offset-4 hover:underline">
            Oppure proponi i tuoi libri
          </Link>
        </Card>
      )}
    </div>
  )
}

function Segnalibro({ bookId, pagine }: { bookId: string; pagine: number }) {
  const { profile } = useAuth()
  const queryClient = useQueryClient()

  const { data: righe } = useQuery({
    queryKey: ['avanzamento', bookId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reading_progress')
        .select('user_id, pagina, percentuale, profilo:profiles(nome, avatar_url)')
        .eq('book_id', bookId)
        .order('percentuale', { ascending: false })
      if (error) throw error
      return data
    },
  })

  const mia = paginaCorrente(righe?.find((r) => r.user_id === profile?.id), pagine)
  const [bozza, setBozza] = useState<number | null>(null)
  const valore = bozza ?? mia

  const mutationKey = ['salva-avanzamento', bookId]
  const salva = useMutation({
    mutationKey,
    // In coda, uno dopo l'altro: i tocchi rapidi su − e + arrivano al database nell'ordine giusto.
    scope: { id: `avanzamento-${bookId}` },
    mutationFn: async (pagina: number) => {
      const { error } = await supabase
        .from('reading_progress')
        .upsert(
          { user_id: profile!.id, book_id: bookId, pagina, percentuale: percentualeDaPagina(pagina, pagine) },
          { onConflict: 'user_id,book_id' },
        )
      if (error) throw error
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ['avanzamento', bookId] })
      // Con altri salvataggi in coda lo slider resta sull'ultimo valore scelto.
      if (queryClient.isMutating({ mutationKey }) === 1) setBozza(null)
    },
  })

  function conferma(pagina: number) {
    if (pagina !== (salva.isPending ? salva.variables : mia)) salva.mutate(pagina)
  }

  function sposta(pagina: number) {
    setBozza(pagina)
    conferma(pagina)
  }

  const altri = righe?.filter((r) => r.user_id !== profile?.id) ?? []

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-lg font-semibold">Il tuo segnalibro</h2>
        <p className="text-sm text-ink-muted">
          <strong className="text-ink">
            pagina {valore} di {pagine}
          </strong>{' '}
          · {percentualeDaPagina(valore, pagine)}%
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          className="size-11 shrink-0 touch-manipulation px-0!"
          aria-label="Una pagina indietro"
          disabled={!righe || valore <= 0}
          onClick={() => sposta(valore - 1)}
        >
          <Minus size={18} aria-hidden />
        </Button>
        <input
          type="range"
          min={0}
          max={pagine}
          value={valore}
          disabled={!righe}
          aria-label="Pagina raggiunta"
          onChange={(e) => setBozza(Number(e.target.value))}
          onPointerUp={(e) => conferma(Number(e.currentTarget.value))}
          onKeyUp={(e) => conferma(Number(e.currentTarget.value))}
          className="min-w-0 flex-1 accent-wine"
        />
        <Button
          variant="secondary"
          className="size-11 shrink-0 touch-manipulation px-0!"
          aria-label="Una pagina avanti"
          disabled={!righe || valore >= pagine}
          onClick={() => sposta(valore + 1)}
        >
          <Plus size={18} aria-hidden />
        </Button>
      </div>
      {salva.isError && (
        <p role="alert" className="text-sm text-wine">
          {messaggioErrore(salva.error)}
        </p>
      )}

      {altri.length > 0 && (
        <ul className="flex flex-col gap-2.5 border-t border-line pt-4">
          {altri.map((r) => (
            <li key={r.user_id} className="flex items-center gap-3">
              <Avatar nome={r.profilo?.nome ?? '?'} url={r.profilo?.avatar_url} size={28} />
              <span className="w-20 truncate text-sm">{r.profilo?.nome.split(' ')[0]}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                <span className="block h-full rounded-full bg-library" style={{ width: `${r.percentuale}%` }} />
              </span>
              <span className="w-10 text-right text-xs text-ink-muted">{r.percentuale}%</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
