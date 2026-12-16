import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useEffect } from 'react'
import { supabase } from '../lib/supabase'

/** Invalida le query indicate quando cambia una delle tabelle (Supabase Realtime, filtrato da RLS). */
export function useRealtime(nome: string, tabelle: string[], chiavi: QueryKey[]) {
  const queryClient = useQueryClient()
  const tab = tabelle.join(',')
  const keys = JSON.stringify(chiavi)

  useEffect(() => {
    const invalida = () => {
      for (const queryKey of JSON.parse(keys) as QueryKey[]) queryClient.invalidateQueries({ queryKey })
    }
    const canale = supabase.channel(`rt-${nome}`)
    for (const table of tab.split(',')) canale.on('postgres_changes', { event: '*', schema: 'public', table }, invalida)
    // Recupera le modifiche avvenute prima dell'iscrizione (cambio pagina, riconnessione dopo standby).
    canale.subscribe((stato) => {
      if (stato === 'SUBSCRIBED') invalida()
    })
    return () => {
      supabase.removeChannel(canale)
    }
  }, [nome, tab, keys, queryClient])
}
