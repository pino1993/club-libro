import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, LibraryBig, Star } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { useClassifica } from '../hooks/useClassifica'
import { formatoData } from '../lib/date'
import { supabase } from '../lib/supabase'
import { BookCover } from '../ui/BookCover'
import { Card } from '../ui/Card'
import { Riepilogo } from './Incontro'

const meseAnno = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' })

export default function Libreria() {
  const { data: libri, isPending } = useClassifica()

  if (isPending) return <Card className="h-56 animate-pulse" />

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold">La nostra libreria</h1>
        <p className="text-sm text-ink-muted">
          {libri?.length ? `${libri.length} ${libri.length === 1 ? 'libro letto' : 'libri letti'} insieme, dal più amato.` : ''}
        </p>
      </header>

      {!libri?.length ? (
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <LibraryBig size={40} strokeWidth={1.3} className="text-gold" aria-hidden />
          <p className="font-serif text-lg">Lo scaffale è vuoto… il primo libro arriverà presto.</p>
        </Card>
      ) : (
        <ol className="flex flex-col gap-3" aria-label="Classifica">
          {libri.map((l, i) => (
            <li key={l.book_id}>
              <Link to={`/libreria/${l.book_id}`} className="block">
                <Card className="flex items-center gap-4 transition hover:border-gold/60">
                  <span className={`w-6 text-center font-serif text-xl ${i === 0 ? 'text-gold' : 'text-ink-muted'}`}>{i + 1}</span>
                  <BookCover titolo={l.titolo} autore={l.autore} src={l.copertina_url} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-lg font-semibold">{l.titolo}</p>
                    <p className="truncate text-sm text-ink-muted">{l.autore}</p>
                    <p className="truncate text-xs text-ink-muted">
                      proposto da {l.proposto_da} · <span className="first-letter:uppercase">{meseAnno.format(new Date(l.data_incontro))}</span>
                    </p>
                  </div>
                  <p className="flex flex-col items-center" aria-label={l.media_finale == null ? 'Nessun voto' : `Media ${l.media_finale} su 5`}>
                    <span className="flex items-center gap-1 font-serif text-xl text-wine">
                      <Star size={16} className="fill-gold text-gold" aria-hidden />
                      {l.media_finale ?? '–'}
                    </span>
                    <span className="text-[11px] text-ink-muted">{l.votanti === 1 ? '1 voto' : `${l.votanti} voti`}</span>
                  </p>
                </Card>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

export function LibroLetto() {
  const { id } = useParams()
  const { data, isPending } = useQuery({
    queryKey: ['libro-letto', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('books')
        .select('*, proponente:profiles!books_proposto_da_fkey(nome), incontro:meetings(*)')
        .eq('id', id!)
        .maybeSingle()
      if (error) throw error
      return data
    },
  })

  if (isPending) return <Card className="h-56 animate-pulse" />

  return (
    <div className="flex flex-col gap-6">
      <Link to="/libreria" className="flex items-center gap-1 text-sm font-semibold text-wine">
        <ChevronLeft size={16} aria-hidden /> La nostra libreria
      </Link>
      {!data ? (
        <p className="text-center text-ink-muted">Libro non trovato.</p>
      ) : (
        <>
          <header className="flex items-end gap-4">
            <BookCover titolo={data.titolo} autore={data.autore} src={data.copertina_url} size="md" />
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold">{data.titolo}</h1>
              <p className="text-sm text-ink-muted">{data.autore}</p>
              <p className="text-sm text-ink-muted">proposto da {data.proponente?.nome}</p>
              {data.incontro && <p className="mt-1 text-xs text-ink-muted first-letter:uppercase">{formatoData.format(new Date(data.incontro.data_ora))}</p>}
            </div>
          </header>
          {data.incontro?.fase === 'concluso' ? (
            <Riepilogo meetingId={data.incontro.id} libro={data} />
          ) : (
            <p className="text-center text-sm text-ink-muted">I voti compaiono quando l'incontro è concluso.</p>
          )}
        </>
      )}
    </div>
  )
}
