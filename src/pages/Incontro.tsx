import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, CalendarPlus, Check, MapPin, Quote, Share2, Star, UtensilsCrossed, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { useLibroCorrente } from '../hooks/useLibroCorrente'
import { useRealtime } from '../hooks/useRealtime'
import { linkGoogleCalendar, scaricaIcs, type EventoIncontro } from '../lib/calendario'
import { condividiCartolina, type DatiCartolina } from '../lib/cartolina'
import type { Database } from '../lib/database.types'
import { formatoData, perInputLocale } from '../lib/date'
import { messaggioErrore } from '../lib/errori'
import { avvisa } from '../lib/push'
import { supabase } from '../lib/supabase'
import { Avatar } from '../ui/Avatar'
import { BookCover } from '../ui/BookCover'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Input } from '../ui/Input'

type Meeting = Database['public']['Tables']['meetings']['Row']
type Fase = 'programmato' | 'voto_freddo' | 'voto_finale' | 'concluso'

const fasi: { fase: Fase; nome: string }[] = [
  { fase: 'programmato', nome: 'Invito' },
  { fase: 'voto_freddo', nome: 'Voto a freddo' },
  { fase: 'voto_finale', nome: 'Voto finale' },
  { fase: 'concluso', nome: 'Riepilogo' },
]

/** Senza libro in lettura si mostra l'ultimo incontro concluso. */
function useUltimoIncontro(attivo: boolean) {
  return useQuery({
    queryKey: ['ultimo-incontro'],
    enabled: attivo,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('meetings')
        .select('*, libro:books(*, proponente:profiles!books_proposto_da_fkey(nome, avatar_url))')
        .order('data_ora', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (error) throw error
      return data
    },
  })
}

export default function Incontro() {
  const { isAdmin } = useAuth()
  const { data: libroCorrente, isPending } = useLibroCorrente()
  const { data: ultimo, isPending: ultimoPending } = useUltimoIncontro(!isPending && !libroCorrente)
  const [modifica, setModifica] = useState(false)
  useRealtime('incontro', ['meetings', 'books', 'meeting_attendance'], [['libro-corrente'], ['ultimo-incontro'], ['presenze'], ['stats']])

  if (isPending || (!libroCorrente && ultimoPending)) return <Card className="h-56 animate-pulse" />

  const libro = libroCorrente ?? ultimo?.libro ?? null
  const incontro: Meeting | null = libroCorrente ? libroCorrente.incontro : (ultimo ?? null)

  if (!libro) {
    return (
      <Card className="flex flex-col gap-3 text-center">
        <p className="font-serif text-xl">Nessun incontro in programma.</p>
        <Link to="/estrazione" className="font-semibold text-wine underline-offset-4 hover:underline">
          Vai all'estrazione →
        </Link>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center gap-4">
        <BookCover titolo={libro.titolo} autore={libro.autore} src={libro.copertina_url} size="sm" />
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-widest text-gold uppercase">Incontro</p>
          <h1 className="truncate text-2xl font-semibold">{libro.titolo}</h1>
          <p className="truncate text-sm text-ink-muted">
            {libro.autore} · proposto da {libro.proponente?.nome}
          </p>
        </div>
      </header>

      {!incontro || modifica ? (
        isAdmin && libroCorrente ? (
          <FormIncontro bookId={libro.id} incontro={incontro} onFatto={() => setModifica(false)} />
        ) : (
          <p className="text-center text-sm text-ink-muted">L'admin non ha ancora fissato la data dell'incontro.</p>
        )
      ) : (
        <>
          <Invito incontro={incontro} titoloLibro={libro.titolo} onModifica={isAdmin && incontro.fase !== 'concluso' ? () => setModifica(true) : undefined} />
          <Fasi incontro={incontro} />
          {incontro.fase === 'programmato' && <Presenze meetingId={incontro.id} />}
          {(incontro.fase === 'voto_freddo' || incontro.fase === 'voto_finale') && <Voto incontro={incontro} />}
          {incontro.fase === 'concluso' && <Riepilogo meetingId={incontro.id} libro={libro} />}
          {!libroCorrente && (
            <Link to="/estrazione" className="text-center font-semibold text-wine underline-offset-4 hover:underline">
              Il libro è chiuso: vai alla prossima estrazione →
            </Link>
          )}
          {isAdmin && <AdminFase incontro={incontro} libroInLettura={!!libroCorrente} />}
        </>
      )}
    </div>
  )
}

function Invito({ incontro, titoloLibro, onModifica }: { incontro: Meeting; titoloLibro: string; onModifica?: () => void }) {
  return (
    <Card className="flex flex-col gap-2 border-gold/40 bg-gold/5">
      <p className="flex items-center gap-2 font-serif text-lg first-letter:uppercase">
        <CalendarDays size={18} className="shrink-0 text-gold" aria-hidden />
        {formatoData.format(new Date(incontro.data_ora))}
      </p>
      {incontro.luogo && (
        <p className="flex items-center gap-2 text-sm">
          <MapPin size={16} className="shrink-0 text-ink-muted" aria-hidden /> {incontro.luogo}
        </p>
      )}
      {incontro.note_extra && (
        <p className="flex items-center gap-2 text-sm">
          <UtensilsCrossed size={16} className="shrink-0 text-ink-muted" aria-hidden /> {incontro.note_extra}
        </p>
      )}
      {incontro.fase === 'programmato' && (
        <AggiungiAlCalendario
          evento={{ id: incontro.id, dataOra: incontro.data_ora, titoloLibro, luogo: incontro.luogo, abbinamento: incontro.note_extra }}
        />
      )}
      {onModifica && (
        <Button variant="ghost" className="self-start px-0" onClick={onModifica}>
          Modifica invito
        </Button>
      )}
    </Card>
  )
}

function AggiungiAlCalendario({ evento }: { evento: EventoIncontro }) {
  return (
    <div className="mt-2 flex flex-col gap-2 border-t border-line pt-3">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <CalendarPlus size={16} className="shrink-0 text-gold" aria-hidden /> Aggiungi al calendario
      </p>
      <div className="flex flex-wrap gap-2">
        <a
          href={linkGoogleCalendar(evento)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-5 text-sm font-semibold transition hover:border-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          Google Calendar
        </a>
        <Button variant="secondary" onClick={() => scaricaIcs(evento)}>
          iPhone / Outlook
        </Button>
      </div>
    </div>
  )
}

function FormIncontro({ bookId, incontro, onFatto }: { bookId: string; incontro: Meeting | null; onFatto: () => void }) {
  const queryClient = useQueryClient()
  const [bozza, setBozza] = useState({
    data_ora: incontro ? perInputLocale(incontro.data_ora) : '',
    luogo: incontro?.luogo ?? '',
    note_extra: incontro?.note_extra ?? '',
  })

  const salva = useMutation({
    mutationFn: async () => {
      const valori = { ...bozza, data_ora: new Date(bozza.data_ora).toISOString(), luogo: bozza.luogo.trim(), note_extra: bozza.note_extra.trim() }
      const { error } = incontro
        ? await supabase.from('meetings').update(valori).eq('id', incontro.id)
        : await supabase.from('meetings').insert({ ...valori, book_id: bookId })
      if (error) throw error
    },
    onSuccess: () => {
      avvisa('incontro', { modificato: incontro !== null })
      queryClient.invalidateQueries({ queryKey: ['libro-corrente'] })
      onFatto()
    },
  })

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    salva.mutate()
  }

  return (
    <Card>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{incontro ? 'Modifica invito' : "Fissa l'incontro"}</h2>
        <Input label="Data e ora" name="data_ora" type="datetime-local" required value={bozza.data_ora} onChange={(e) => setBozza({ ...bozza, data_ora: e.target.value })} />
        <Input label="Luogo" name="luogo" maxLength={200} placeholder="es. Da Giulia, via Roma 1" value={bozza.luogo} onChange={(e) => setBozza({ ...bozza, luogo: e.target.value })} />
        <Input
          label="Abbinamento (cibo, vino…)"
          name="note_extra"
          maxLength={300}
          placeholder="es. Tè verde e dolcetti giapponesi"
          value={bozza.note_extra}
          onChange={(e) => setBozza({ ...bozza, note_extra: e.target.value })}
        />
        {salva.isError && <Errore testo={messaggioErrore(salva.error)} />}
        <div className="flex gap-2">
          {incontro && (
            <Button type="button" variant="ghost" onClick={onFatto}>
              Annulla
            </Button>
          )}
          <Button type="submit" className="flex-1" disabled={salva.isPending}>
            {incontro ? 'Salva' : 'Invia invito'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function Fasi({ incontro }: { incontro: Meeting }) {
  const attuale = fasi.findIndex((f) => f.fase === incontro.fase)
  return (
    <ol aria-label="Fasi dell'incontro" className="grid grid-cols-4 gap-1 text-center text-[11px]">
      {fasi.map((f, i) => (
        <li key={f.fase} aria-current={i === attuale ? 'step' : undefined} className="flex flex-col items-center gap-1.5">
          <span className={`h-1.5 w-full rounded-full ${i <= attuale ? 'bg-wine' : 'bg-line'}`} />
          <span className={i === attuale ? 'font-semibold text-wine' : 'text-ink-muted'}>{f.nome}</span>
        </li>
      ))}
    </ol>
  )
}

function Presenze({ meetingId }: { meetingId: string }) {
  const { profile } = useAuth()
  const queryClient = useQueryClient()

  const { data: righe = [] } = useQuery({
    queryKey: ['presenze', meetingId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('meeting_attendance')
        .select('user_id, presente, profilo:profiles(nome, avatar_url)')
        .eq('meeting_id', meetingId)
      if (error) throw error
      return data
    },
  })

  const rispondi = useMutation({
    mutationFn: async (presente: boolean) => {
      const { error } = await supabase
        .from('meeting_attendance')
        .upsert({ meeting_id: meetingId, user_id: profile!.id, presente }, { onConflict: 'meeting_id,user_id' })
      if (error) throw error
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['presenze', meetingId] }),
  })

  const mia = righe.find((r) => r.user_id === profile?.id)?.presente
  const ci = righe.filter((r) => r.presente)
  const no = righe.filter((r) => !r.presente)

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Ci sarai?</h2>
      <div className="grid grid-cols-2 gap-2">
        <Button variant={mia === true ? 'primary' : 'secondary'} aria-pressed={mia === true} disabled={rispondi.isPending} onClick={() => rispondi.mutate(true)}>
          <Check size={16} aria-hidden /> Ci sono
        </Button>
        <Button variant={mia === false ? 'primary' : 'secondary'} aria-pressed={mia === false} disabled={rispondi.isPending} onClick={() => rispondi.mutate(false)}>
          <X size={16} aria-hidden /> Non ci sono
        </Button>
      </div>
      {rispondi.isError && <Errore testo={messaggioErrore(rispondi.error)} />}
      <ListaPersone titolo={`Ci saranno · ${ci.length}`} persone={ci} />
      {no.length > 0 && <ListaPersone titolo={`Non ci saranno · ${no.length}`} persone={no} />}
    </Card>
  )
}

function ListaPersone({ titolo, persone }: { titolo: string; persone: { user_id: string; profilo: { nome: string; avatar_url: string | null } | null }[] }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold tracking-widest text-ink-muted uppercase">{titolo}</p>
      <ul className="flex flex-wrap gap-2">
        {persone.map((p) => (
          <li key={p.user_id} className="flex items-center gap-1.5 rounded-full bg-paper py-1 pr-3 pl-1 text-sm">
            <Avatar nome={p.profilo?.nome ?? '?'} url={p.profilo?.avatar_url} size={24} />
            {p.profilo?.nome.split(' ')[0]}
          </li>
        ))}
      </ul>
    </div>
  )
}

function useStats(meetingId: string, inVoto: boolean) {
  return useQuery({
    queryKey: ['stats', meetingId],
    // I voti altrui non passano da Realtime (RLS): durante il voto i conteggi si aggiornano ogni 15 s.
    refetchInterval: inVoto ? 15_000 : false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('meeting_stats', { p_meeting_id: meetingId })
      if (error) throw error
      return data[0]
    },
  })
}

function Voto({ incontro }: { incontro: Meeting }) {
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const finale = incontro.fase === 'voto_finale'
  const { data: stats } = useStats(incontro.id, true)

  const { data: mio } = useQuery({
    queryKey: ['mio-voto', incontro.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('reviews').select('*').eq('meeting_id', incontro.id).eq('user_id', profile!.id).maybeSingle()
      if (error) throw error
      return data
    },
  })

  const [voto, setVoto] = useState<number | null>(null)
  const [commento, setCommento] = useState<string | null>(null)
  const [citazione, setCitazione] = useState<string | null>(null)
  const votoMostrato = voto ?? (finale ? mio?.voto_finale : mio?.voto_freddo) ?? null

  const salva = useMutation({
    mutationFn: async () => {
      // Si inviano solo i campi della fase aperta: il trigger rifiuta le modifiche fuori fase.
      const campi = finale
        ? { voto_finale: votoMostrato, commento: (commento ?? mio?.commento ?? '').trim() || null, citazione: (citazione ?? mio?.citazione ?? '').trim() || null }
        : { voto_freddo: votoMostrato }
      const { error } = await supabase
        .from('reviews')
        .upsert({ meeting_id: incontro.id, user_id: profile!.id, ...campi }, { onConflict: 'meeting_id,user_id' })
      if (error) throw error
    },
    onSuccess: () => {
      setVoto(null)
      queryClient.invalidateQueries({ queryKey: ['mio-voto', incontro.id] })
      queryClient.invalidateQueries({ queryKey: ['stats', incontro.id] })
    },
  })

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (votoMostrato) salva.mutate()
  }

  const votanti = finale ? stats?.votanti_finale : stats?.votanti_freddo

  return (
    <Card>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold">{finale ? 'Il tuo voto finale' : 'Il tuo voto a freddo'}</h2>
          <p className="text-sm text-ink-muted">
            {finale
              ? 'Dopo la chiacchierata: hai cambiato idea?'
              : 'Prima di parlarne: che impressione ti ha lasciato? I voti restano segreti fino al riepilogo.'}
          </p>
        </div>

        {finale && stats?.media_freddo != null && (
          <p className="rounded-xl bg-paper px-4 py-2 text-sm">
            Media a freddo del club: <strong>{stats.media_freddo}</strong>
            {mio?.voto_freddo && <> · il tuo: {mio.voto_freddo}</>}
          </p>
        )}

        <Stelle valore={votoMostrato} onChange={setVoto} />

        {finale && (
          <>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Commento (facoltativo)
              <textarea
                rows={3}
                maxLength={1000}
                value={commento ?? mio?.commento ?? ''}
                onChange={(e) => setCommento(e.target.value)}
                className="rounded-xl border border-line bg-surface px-4 py-3 text-base focus:border-wine focus:ring-2 focus:ring-wine/20 focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Una citazione che ti è rimasta (facoltativa)
              <textarea
                rows={2}
                maxLength={500}
                value={citazione ?? mio?.citazione ?? ''}
                onChange={(e) => setCitazione(e.target.value)}
                className="rounded-xl border border-line bg-surface px-4 py-3 font-serif text-base italic focus:border-wine focus:ring-2 focus:ring-wine/20 focus:outline-none"
              />
            </label>
          </>
        )}

        {salva.isError && <Errore testo={messaggioErrore(salva.error)} />}
        {salva.isSuccess && <p className="text-sm text-library">Voto salvato. Puoi cambiarlo finché la fase è aperta.</p>}
        <Button type="submit" disabled={!votoMostrato || salva.isPending}>
          {(finale ? mio?.voto_finale : mio?.voto_freddo) ? 'Aggiorna voto' : 'Vota'}
        </Button>
        <p className="text-center text-xs text-ink-muted">
          Hanno votato in {votanti ?? 0}
        </p>
      </form>
    </Card>
  )
}

function Stelle({ valore, onChange }: { valore: number | null; onChange: (v: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Voto da 1 a 5" className="flex justify-center gap-2">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={valore === n}
          aria-label={`${n} ${n === 1 ? 'stella' : 'stelle'}`}
          onClick={() => onChange(n)}
          className="grid size-12 place-items-center rounded-full transition hover:bg-gold/10"
        >
          <Star size={32} className={valore != null && n <= valore ? 'fill-gold text-gold' : 'text-line'} />
        </button>
      ))}
    </div>
  )
}

export function Riepilogo({ meetingId, libro }: { meetingId: string; libro: { titolo: string; autore: string } }) {
  const { data: stats } = useStats(meetingId, false)
  const { data: voti = [] } = useQuery({
    queryKey: ['voti', meetingId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('meeting_votes', { p_meeting_id: meetingId })
      if (error) throw error
      return data
    },
  })

  const cambiati = voti.filter((v) => v.cambio != null && v.cambio !== 0)
  const citazioni = voti.filter((v) => v.citazione || v.commento)

  return (
    <div className="flex flex-col gap-4">
      <Card className="grid grid-cols-3 gap-2 text-center">
        <Dato etichetta="A freddo" valore={stats?.media_freddo} />
        <Dato etichetta="Finale" valore={stats?.media_finale} forte />
        <Dato etichetta="Scarto" valore={stats?.scarto} segno />
        <p className="col-span-3 text-xs text-ink-muted">{stats?.votanti_finale === 1 ? '1 voto finale' : `${stats?.votanti_finale ?? 0} voti finali`}</p>
      </Card>

      {voti.length > 0 && (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">I voti del club</h2>
          <ul className="flex flex-col gap-2">
            {voti.map((v) => (
              <li key={v.user_id} className="flex items-center gap-3 text-sm">
                <span className="flex-1 truncate">{v.nome}</span>
                <span className="text-ink-muted">{v.voto_freddo ?? '–'}</span>
                <span aria-hidden className="text-ink-muted">→</span>
                <strong className="w-4 text-right">{v.voto_finale ?? '–'}</strong>
              </li>
            ))}
          </ul>
          {cambiati.length > 0 && (
            <p className="border-t border-line pt-3 text-sm">
              <strong>Hanno cambiato idea:</strong>{' '}
              {cambiati.map((v) => `${v.nome.split(' ')[0]} (${v.cambio > 0 ? '+' : ''}${v.cambio})`).join(', ')}
            </p>
          )}
        </Card>
      )}

      {citazioni.map((v) => (
        <Card key={v.user_id} className="flex flex-col gap-2">
          {v.citazione && (
            <blockquote className="flex gap-2 font-serif text-lg italic">
              <Quote size={18} className="mt-1 shrink-0 text-gold" aria-hidden />
              {v.citazione}
            </blockquote>
          )}
          {v.commento && <p className="text-sm">{v.commento}</p>}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-ink-muted">— {v.nome}</p>
            {v.citazione && <CondividiCitazione dati={{ citazione: v.citazione, nome: v.nome, titolo: libro.titolo, autore: libro.autore }} />}
          </div>
        </Card>
      ))}
    </div>
  )
}

function CondividiCitazione({ dati }: { dati: DatiCartolina }) {
  const condividi = useMutation({ mutationFn: () => condividiCartolina(dati) })
  return (
    <div className="flex flex-col items-end">
      <Button variant="ghost" className="min-h-9 px-3" onClick={() => condividi.mutate()} disabled={condividi.isPending}>
        <Share2 size={16} aria-hidden /> {condividi.isPending ? 'Preparo…' : 'Condividi'}
      </Button>
      {condividi.isError && (
        <p role="alert" className="text-sm text-wine">
          {messaggioErrore(condividi.error)}
        </p>
      )}
    </div>
  )
}

function Dato({ etichetta, valore, forte, segno }: { etichetta: string; valore?: number | null; forte?: boolean; segno?: boolean }) {
  const testo = valore == null ? '–' : `${segno && valore > 0 ? '+' : ''}${valore}`
  return (
    <div className="flex flex-col gap-1">
      <span className={`font-serif ${forte ? 'text-3xl text-wine' : 'text-2xl'}`}>{testo}</span>
      <span className="text-xs text-ink-muted">{etichetta}</span>
    </div>
  )
}

function AdminFase({ incontro, libroInLettura }: { incontro: Meeting; libroInLettura: boolean }) {
  const queryClient = useQueryClient()
  const prossima = fasi[fasi.findIndex((f) => f.fase === incontro.fase) + 1]

  const avanza = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('avanza_fase', { p_meeting_id: incontro.id })
      if (error) throw error
    },
    // La funzione avvisa solo se la nuova fase apre un voto.
    onSuccess: () => avvisa('fase'),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['libro-corrente'] })
      queryClient.invalidateQueries({ queryKey: ['stats', incontro.id] })
    },
  })

  const chiudi = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('chiudi_libro_corrente')
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['libro-corrente'] })
      queryClient.invalidateQueries({ queryKey: ['ultimo-incontro'] })
      queryClient.invalidateQueries({ queryKey: ['estrazione'] })
      queryClient.invalidateQueries({ queryKey: ['classifica'] })
    },
  })

  if (!prossima && !libroInLettura) return null

  return (
    <section className="flex flex-col gap-3 border-t border-line pt-6">
      <h2 className="text-sm font-semibold tracking-widest text-ink-muted uppercase">Amministrazione</h2>
      {prossima && (
        <Button variant="secondary" disabled={avanza.isPending} onClick={() => confirm(`Passare a "${prossima.nome}"? Non si torna indietro.`) && avanza.mutate()}>
          Fase successiva: {prossima.nome}
        </Button>
      )}
      {!prossima && libroInLettura && (
        <Button disabled={chiudi.isPending} onClick={() => confirm('Chiudere il libro? Andrà in libreria e si aprirà la prossima estrazione.') && chiudi.mutate()}>
          Chiudi il libro e apri l'estrazione
        </Button>
      )}
      {(avanza.isError || chiudi.isError) && <Errore testo={messaggioErrore(avanza.error ?? chiudi.error)} />}
      {chiudi.isSuccess && (
        <Link to="/estrazione" className="text-center font-semibold text-wine underline-offset-4 hover:underline">
          Vai all'estrazione →
        </Link>
      )}
    </section>
  )
}

function Errore({ testo }: { testo: string }) {
  return (
    <p role="alert" className="rounded-xl bg-wine/10 px-4 py-3 text-sm text-wine">
      {testo}
    </p>
  )
}
