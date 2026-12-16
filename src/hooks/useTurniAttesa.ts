import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/useAuth'
import { supabase } from '../lib/supabase'

/** Turni di pausa che restano al membro corrente dopo aver vinto un'estrazione (0 = può proporre). */
export function useTurniAttesa() {
  const { profile } = useAuth()

  return useQuery({
    queryKey: ['turni-attesa', profile?.id],
    enabled: !!profile,
    queryFn: async () => {
      const { data: settings, error: e1 } = await supabase.from('club_settings').select('turni_attesa').single()
      if (e1) throw e1
      if (settings.turni_attesa === 0) return 0

      // Stessa regola di membri_in_attesa(): contano solo le ultime N estrazioni non forzate.
      const { data: draws, error: e2 } = await supabase
        .from('draws')
        .select('vincitore_id')
        .eq('forzata', false)
        .order('turno', { ascending: false })
        .limit(settings.turni_attesa)
      if (e2) throw e2

      const indice = draws.findIndex((d) => d.vincitore_id === profile!.id)
      return indice === -1 ? 0 : settings.turni_attesa - indice
    },
  })
}
