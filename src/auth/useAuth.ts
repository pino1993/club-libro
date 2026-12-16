import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'
import type { Database } from '../lib/database.types'

export type Profile = Database['public']['Tables']['profiles']['Row']

export interface AuthState {
  session: Session | null
  profile: Profile | null
  loading: boolean
  isAdmin: boolean
  isMember: boolean
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth va usato dentro <AuthProvider>')
  return ctx
}
