import { useQueryClient } from '@tanstack/react-query'
import { Hourglass } from 'lucide-react'
import { useEffect } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { Caricamento } from '../auth/guards'
import { avvisa } from '../lib/push'
import { Button } from '../ui/Button'

export default function Attesa() {
  const { session, profile, loading, isMember, signOut } = useAuth()
  const queryClient = useQueryClient()

  const disattivo = profile?.stato === 'disattivo'

  // Avvisa gli admin una volta sola per dispositivo; la funzione accetta solo profili nuovi in attesa.
  useEffect(() => {
    if (profile?.stato !== 'in_attesa') return
    const chiave = `nuovo-socio-avvisato-${profile.id}`
    if (localStorage.getItem(chiave)) return
    localStorage.setItem(chiave, '1')
    avvisa('nuovo_socio')
  }, [profile?.id, profile?.stato])

  if (loading) return <Caricamento />
  if (!session) return <Navigate to="/login" replace />
  if (isMember) return <Navigate to="/" replace />

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="grid size-20 place-items-center rounded-full bg-gold/15 text-gold">
        <Hourglass size={34} strokeWidth={1.5} aria-hidden />
      </div>
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold">{disattivo ? 'Tessera sospesa' : 'Quasi dentro!'}</h1>
        <p className="text-ink-muted">
          {disattivo
            ? 'Il tuo accesso al club è stato disattivato. Se pensi sia un errore, scrivi a un amministratore.'
            : `Ciao ${profile?.nome ?? ''}, la tua richiesta è arrivata. Appena un amministratore ti approva potrai entrare.`}
        </p>
      </div>
      <div className="flex w-full flex-col gap-2">
        {!disattivo && (
          <Button onClick={() => queryClient.invalidateQueries({ queryKey: ['profile'] })}>Controlla di nuovo</Button>
        )}
        <Button variant="ghost" onClick={signOut}>
          Esci
        </Button>
      </div>
    </main>
  )
}
