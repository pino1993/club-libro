import { BookMarked, Dices, Home, LibraryBig, LogOut, Settings, Wine } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { Avatar } from './Avatar'

const tabs = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/proposte', label: 'Proposte', icon: BookMarked },
  { to: '/estrazione', label: 'Estrazione', icon: Dices },
  { to: '/incontro', label: 'Incontro', icon: Wine },
  { to: '/libreria', label: 'Libreria', icon: LibraryBig },
]

export function AppShell() {
  const { profile, isAdmin, signOut } = useAuth()

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line/70 bg-paper/90 px-5 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 backdrop-blur">
        <p className="flex-1 font-serif text-lg font-semibold">Club del Libro</p>
        {isAdmin && (
          <NavLink
            to="/admin/membri"
            aria-label="Amministrazione"
            className={({ isActive }) => `grid size-10 place-items-center rounded-full ${isActive ? 'bg-wine/10 text-wine' : 'text-ink-muted hover:text-ink'}`}
          >
            <Settings size={20} />
          </NavLink>
        )}
        {profile && (
          <NavLink to="/profilo" aria-label="Profilo" className="rounded-full focus-visible:outline-2 focus-visible:outline-gold">
            <Avatar nome={profile.nome} url={profile.avatar_url} size={32} />
          </NavLink>
        )}
        <button onClick={signOut} aria-label="Esci" className="grid size-10 place-items-center rounded-full text-ink-muted hover:text-ink">
          <LogOut size={18} />
        </button>
      </header>

      <main className="flex-1 px-5 pt-6 pb-28">
        <Outlet />
      </main>

      <nav
        aria-label="Navigazione principale"
        className="fixed inset-x-0 bottom-0 z-10 mx-auto max-w-md border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        <ul className="grid grid-cols-5">
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition ${isActive ? 'text-wine' : 'text-ink-muted hover:text-ink'}`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={22} strokeWidth={isActive ? 2.2 : 1.6} aria-hidden />
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
