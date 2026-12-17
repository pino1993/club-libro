import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'

/** Libri letti con la media del voto finale, dal più amato. */
export function useClassifica() {
  return useQuery({
    queryKey: ['classifica'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('classifica')
      if (error) throw error
      return data
    },
  })
}
