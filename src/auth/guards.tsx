import { Navigate, Outlet } from 'react-router'
import { useAuth } from './useAuth'

export function Caricamento() {
  return (
    <div className="grid min-h-dvh place-items-center text-ink-muted" role="status">
      <span className="font-serif text-lg italic">Sfoglio le pagine…</span>
    </div>
  )
}

/** Smista l'utente in base a sessione e stato del profilo: login → attesa approvazione → app. */
export function RequireMember() {
  const { session, profile, loading, isMember } = useAuth()
  if (loading) return <Caricamento />
  if (!session) return <Navigate to="/login" replace />
  if (!profile || !isMember) return <Navigate to="/attesa" replace />
  return <Outlet />
}

export function RequireAdmin() {
  const { isAdmin } = useAuth()
  return isAdmin ? <Outlet /> : <Navigate to="/" replace />
}

export function GuestOnly() {
  const { session, loading } = useAuth()
  if (loading) return <Caricamento />
  return session ? <Navigate to="/" replace /> : <Outlet />
}
