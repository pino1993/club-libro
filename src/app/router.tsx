import { createBrowserRouter } from 'react-router'
import { GuestOnly, RequireAdmin, RequireMember } from '../auth/guards'
import Membri from '../pages/admin/Membri'
import Attesa from '../pages/Attesa'
import Estrazione from '../pages/Estrazione'
import Home from '../pages/Home'
import Incontro from '../pages/Incontro'
import Libreria, { LibroLetto } from '../pages/Libreria'
import Login from '../pages/Login'
import Privacy from '../pages/Privacy'
import Profilo from '../pages/Profilo'
import Proposte from '../pages/Proposte'
import { Prossimamente } from '../pages/Prossimamente'
import Termini from '../pages/Termini'
import { AppShell } from '../ui/AppShell'

export const router = createBrowserRouter([
  { element: <GuestOnly />, children: [{ path: '/login', element: <Login /> }] },
  { path: '/attesa', element: <Attesa /> },
  { path: '/privacy', element: <Privacy /> },
  { path: '/termini', element: <Termini /> },
  {
    element: <RequireMember />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Home /> },
          { path: 'proposte', element: <Proposte /> },
          { path: 'estrazione', element: <Estrazione /> },
          { path: 'incontro', element: <Incontro /> },
          { path: 'libreria', element: <Libreria /> },
          { path: 'libreria/:id', element: <LibroLetto /> },
          { path: 'profilo', element: <Profilo /> },
          { element: <RequireAdmin />, children: [{ path: 'admin/membri', element: <Membri /> }] },
        ],
      },
    ],
  },
  { path: '*', element: <Prossimamente titolo="Pagina non trovata" /> },
])
