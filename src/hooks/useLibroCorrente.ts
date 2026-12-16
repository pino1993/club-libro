import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'

/** Il libro attualmente in lettura (null se si attende la prossima estrazione), con proponente e incontro. */
export function useLibroCorrente() {
  return useQuery({
    queryKey: ['libro-corrente'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('books')
        .select('*, proponente:profiles!books_proposto_da_fkey(nome, avatar_url), incontro:meetings(*)')
        .eq('stato', 'in_lettura')
        .maybeSingle()
      if (error) throw error
      return data
    },
  })
}
