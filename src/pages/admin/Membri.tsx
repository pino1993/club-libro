import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useAuth, type Profile } from '../../auth/useAuth'
import { messaggioErrore } from '../../lib/errori'
import { supabase } from '../../lib/supabase'
import { Avatar } from '../../ui/Avatar'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'

const gruppi: { stato: Profile['stato']; titolo: string }[] = [
  { stato: 'in_attesa', titolo: 'Richieste di accesso' },
  { stato: 'attivo', titolo: 'Membri attivi' },
  { stato: 'disattivo', titolo: 'Disattivati' },
]

export default function Membri() {
  const { profile: me } = useAuth()
  const queryClient = useQueryClient()
  const [errore, setErrore] = useState<string | null>(null)

  const { data: membri = [], isPending } = useQuery({
    queryKey: ['membri'],
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('*').order('nome')
      if (error) throw error
      return data
    },
  })

  const imposta = useMutation({
    mutationFn: async (args: { id: string; stato?: string; ruolo?: string }) => {
      const { error } = await supabase.rpc('imposta_membro', { p_user_id: args.id, p_stato: args.stato, p_ruolo: args.ruolo })
      if (error) throw error
    },
    onMutate: () => setErrore(null),
    onError: (e) => setErrore(messaggioErrore(e)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['membri'] }),
  })

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold">Membri</h1>
      {errore && (
        <p role="alert" className="rounded-xl bg-wine/10 px-4 py-3 text-sm text-wine">
          {errore}
        </p>
      )}
      {isPending && <p className="text-ink-muted">Carico l'elenco…</p>}
      {gruppi.map(({ stato, titolo }) => {
        const lista = membri.filter((m) => m.stato === stato)
        if (lista.length === 0) return null
        return (
          <section key={stato} className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold tracking-widest text-ink-muted uppercase">
              {titolo} · {lista.length}
            </h2>
            {lista.map((m) => {
              const io = m.id === me?.id
              const busy = imposta.isPending && imposta.variables?.id === m.id
              return (
                <Card key={m.id} className="flex flex-wrap items-center gap-3 p-4">
                  <Avatar nome={m.nome} url={m.avatar_url} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      {m.nome} {io && <span className="text-ink-muted">(tu)</span>}
                    </p>
                    <p className="text-xs text-ink-muted">{m.ruolo === 'admin' ? 'Amministratore' : 'Membro'}</p>
                  </div>
                  {!io && (
                    <div className="flex gap-2">
                      {m.stato !== 'attivo' && (
                        <Button disabled={busy} onClick={() => imposta.mutate({ id: m.id, stato: 'attivo' })}>
                          {m.stato === 'in_attesa' ? 'Approva' : 'Riattiva'}
                        </Button>
                      )}
                      {m.stato === 'attivo' && (
                        <Button
                          variant="secondary"
                          disabled={busy}
                          onClick={() => imposta.mutate({ id: m.id, ruolo: m.ruolo === 'admin' ? 'membro' : 'admin' })}
                        >
                          {m.ruolo === 'admin' ? 'Togli admin' : 'Rendi admin'}
                        </Button>
                      )}
                      {m.stato !== 'disattivo' && (
                        <Button
                          variant="ghost"
                          disabled={busy}
                          onClick={() => {
                            if (confirm(`Disattivare ${m.nome}?`)) imposta.mutate({ id: m.id, stato: 'disattivo' })
                          }}
                        >
                          {m.stato === 'in_attesa' ? 'Rifiuta' : 'Disattiva'}
                        </Button>
                      )}
                    </div>
                  )}
                </Card>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}
