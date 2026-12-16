import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { supabase } from '../lib/supabase'
import { BookCover } from '../ui/BookCover'
import { Card } from '../ui/Card'

export default function Home() {
  const { profile } = useAuth()

  const { data: libro, isPending } = useQuery({
    queryKey: ['libro-corrente'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('books')
        .select('*, proponente:profiles!books_proposto_da_fkey(nome)')
        .eq('stato', 'in_lettura')
        .maybeSingle()
      if (error) throw error
      return data
    },
  })

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold">Ciao {profile?.nome.split(' ')[0]}</h1>

      {isPending ? (
        <Card className="h-56 animate-pulse" />
      ) : libro ? (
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
      ) : (
        <Card className="flex flex-col gap-3 text-center">
          <p className="text-xs font-semibold tracking-widest text-gold uppercase">Libro del mese</p>
          <p className="font-serif text-xl">Lo scaffale aspetta la prossima estrazione.</p>
          <Link to="/proposte" className="font-semibold text-wine underline-offset-4 hover:underline">
            Intanto, proponi i tuoi libri →
          </Link>
        </Card>
      )}
    </div>
  )
}
