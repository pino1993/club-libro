import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, BellOff, Download, LogOut, Monitor, Moon, Sun } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { useClassifica } from '../hooks/useClassifica'
import { messaggioErrore } from '../lib/errori'
import { attivaNotifiche, disattivaNotifiche, iscrizioneAttuale, pushSupportato } from '../lib/push'
import { supabase } from '../lib/supabase'
import { useTema, type Tema } from '../lib/tema'
import { Avatar } from '../ui/Avatar'
import { BookCover } from '../ui/BookCover'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'

const socioDal = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' })
const statoLibro: Record<string, string> = { proposto: 'sullo scaffale', lettura: 'in lettura', letto: 'letto' }

function useMieiDati(userId: string) {
  return useQuery({
    queryKey: ['profilo', userId],
    queryFn: async () => {
      const [proposte, voti] = await Promise.all([
        supabase.from('books').select('id, titolo, autore, copertina_url, stato').eq('proposto_da', userId).order('created_at', { ascending: false }),
        supabase.from('reviews').select('meeting_id', { count: 'exact', head: true }).eq('user_id', userId).not('voto_finale', 'is', null),
      ])
      for (const r of [proposte, voti]) if (r.error) throw r.error
      return { proposte: proposte.data!, votiDati: voti.count ?? 0 }
    },
  })
}

export default function Profilo() {
  const { profile, signOut } = useAuth()
  const { data } = useMieiDati(profile!.id)
  const { data: classifica = [] } = useClassifica()

  const mediePerLibro = new Map(classifica.map((l) => [l.book_id, l.media_finale]))
  const mieMedie = (data?.proposte ?? []).map((p) => mediePerLibro.get(p.id)).filter((m): m is number => m != null)
  const mediaRicevuta = mieMedie.length ? (mieMedie.reduce((a, b) => a + b, 0) / mieMedie.length).toFixed(1) : null
  const letti = classifica.length

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold">Profilo</h1>

      {/* Colori fissi come una tessera vera: non seguono il tema. */}
      <div className="relative flex flex-col gap-4 overflow-hidden rounded-card border border-[#C49A3A]/50 bg-[#7B2D3B] p-5 text-[#F7F1E6] shadow-book">
        <p className="text-xs font-semibold tracking-widest text-[#E0BC62] uppercase">Tessera del club</p>
        <div className="flex items-center gap-4">
          <Avatar nome={profile!.nome} url={profile!.avatar_url} size={56} />
          <div className="min-w-0">
            <p className="truncate font-serif text-2xl font-semibold">{profile!.nome}</p>
            <p className="text-sm opacity-80">
              {profile!.ruolo === 'admin' ? 'Admin' : 'Socio'} dal {socioDal.format(new Date(profile!.created_at))}
            </p>
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-2 border-t border-[#F7F1E6]/20 pt-3 text-center">
          <Dato etichetta="libri letti dal club" valore={letti} />
          <Dato etichetta="voti dati" valore={data?.votiDati ?? '–'} />
          <Dato etichetta="media ai tuoi libri" valore={mediaRicevuta ?? '–'} />
        </dl>
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="mie-proposte">
        <h2 id="mie-proposte" className="text-xl font-semibold">
          Le tue proposte
        </h2>
        {!data?.proposte.length ? (
          <p className="text-sm text-ink-muted">
            Non hai ancora proposto libri.{' '}
            <Link to="/proposte" className="font-semibold text-wine">
              Proponine uno →
            </Link>
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.proposte.map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <BookCover titolo={p.titolo} src={p.copertina_url} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-serif font-semibold">{p.titolo}</p>
                  <p className="truncate text-sm text-ink-muted">{p.autore}</p>
                </div>
                <span className="text-xs text-ink-muted">
                  {statoLibro[p.stato] ?? p.stato}
                  {mediePerLibro.get(p.id) != null && ` · ★ ${mediePerLibro.get(p.id)}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <SceltaTema />
      <Notifiche />
      <Installa />

      <Button variant="secondary" onClick={signOut}>
        <LogOut size={18} aria-hidden /> Esci
      </Button>
    </div>
  )
}

function Dato({ etichetta, valore }: { etichetta: string; valore: string | number }) {
  return (
    <div className="flex flex-col-reverse gap-1">
      <dt className="text-[11px] leading-tight opacity-80">{etichetta}</dt>
      <dd className="font-serif text-2xl text-[#E0BC62]">{valore}</dd>
    </div>
  )
}

const opzioniTema: { valore: Tema; nome: string; icona: typeof Sun }[] = [
  { valore: 'auto', nome: 'Automatico', icona: Monitor },
  { valore: 'chiaro', nome: 'Giorno', icona: Sun },
  { valore: 'scuro', nome: 'Notte', icona: Moon },
]

function SceltaTema() {
  const [tema, scegli] = useTema()
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 font-serif text-xl font-semibold">Tema</legend>
      <div className="grid grid-cols-3 gap-2">
        {opzioniTema.map(({ valore, nome, icona: Icona }) => (
          <label
            key={valore}
            className={`flex cursor-pointer flex-col items-center gap-1 rounded-card border py-3 text-sm transition has-focus-visible:outline-2 has-focus-visible:outline-gold ${
              tema === valore ? 'border-wine bg-wine/10 text-wine' : 'border-line bg-surface text-ink-muted'
            }`}
          >
            <input type="radio" name="tema" value={valore} checked={tema === valore} onChange={() => scegli(valore)} className="sr-only" />
            <Icona size={20} aria-hidden />
            {nome}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Notifiche() {
  const supportato = pushSupportato()
  const { data: attive, isPending } = useQuery({
    queryKey: ['notifiche'],
    queryFn: async () => (await iscrizioneAttuale()) !== null,
    enabled: supportato,
  })
  const queryClient = useQueryClient()
  const cambia = useMutation({
    mutationFn: (accendi: boolean) => (accendi ? attivaNotifiche() : disattivaNotifiche()),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['notifiche'] }),
  })

  let testo = 'Ti avvisiamo per estrazione, incontro e apertura dei voti, e ti ricordiamo di aggiornare il segnalibro e di dire se ci sarai.'
  if (!supportato) {
    testo = /iPhone|iPad|iPod/.test(navigator.userAgent)
      ? "Su iPhone le notifiche arrivano solo con l'app installata (iOS 16.4 o successivo)."
      : 'Questo browser non supporta le notifiche.'
  } else if (Notification.permission === 'denied') {
    testo = 'Hai bloccato le notifiche: riattivale dalle impostazioni del telefono per questa app.'
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex gap-3">
        {attive ? <Bell size={20} className="mt-0.5 shrink-0 text-wine" aria-hidden /> : <BellOff size={20} className="mt-0.5 shrink-0 text-ink-muted" aria-hidden />}
        <div className="flex flex-col gap-1 text-sm">
          <p className="font-semibold">Notifiche {attive ? 'attive' : 'spente'}</p>
          <p className="text-ink-muted">{testo}</p>
        </div>
      </div>
      {supportato && Notification.permission !== 'denied' && (
        <Button variant={attive ? 'ghost' : 'secondary'} disabled={isPending || cambia.isPending} onClick={() => cambia.mutate(!attive)}>
          {attive ? 'Disattiva notifiche' : 'Attiva notifiche'}
        </Button>
      )}
      {cambia.isError && (
        <p role="alert" className="text-sm text-wine">
          {messaggioErrore(cambia.error)}
        </p>
      )}
    </Card>
  )
}

function Installa() {
  const installata = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  if (installata) return null
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
  return (
    <Card className="flex gap-3">
      <Download size={20} className="mt-0.5 shrink-0 text-wine" aria-hidden />
      <div className="flex flex-col gap-1 text-sm">
        <p className="font-semibold">Installa l'app sul telefono</p>
        <p className="text-ink-muted">
          {ios
            ? 'In Safari tocca Condividi, poi "Aggiungi alla schermata Home".'
            : 'Nel menu del browser (⋮) tocca "Installa app" o "Aggiungi a schermata Home".'}
        </p>
      </div>
    </Card>
  )
}
