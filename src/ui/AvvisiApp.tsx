import { RefreshCw, WifiOff } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from './Button'

function iscriviRete(avvisa: () => void) {
  window.addEventListener('online', avvisa)
  window.addEventListener('offline', avvisa)
  return () => {
    window.removeEventListener('online', avvisa)
    window.removeEventListener('offline', avvisa)
  }
}

/** Fascia "senza rete" e invito ad aggiornare quando è pubblicata una nuova versione. */
export function AvvisiApp() {
  const online = useSyncExternalStore(iscriviRete, () => navigator.onLine)
  const {
    needRefresh: [daAggiornare],
    updateServiceWorker,
  } = useRegisterSW()

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-20 mx-auto flex max-w-md flex-col gap-2 px-4">
      {!online && (
        <p role="status" className="flex items-center gap-2 rounded-card bg-ink px-4 py-3 text-sm text-paper shadow-book">
          <WifiOff size={18} aria-hidden />
          Sei senza rete: segna la pagina e riprova tra poco.
        </p>
      )}
      {daAggiornare && (
        <div role="alert" className="pointer-events-auto flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-3 shadow-book">
          <RefreshCw size={18} className="text-wine" aria-hidden />
          <p className="flex-1 text-sm">È uscita una nuova versione dell'app.</p>
          <Button onClick={() => updateServiceWorker(true)}>Aggiorna</Button>
        </div>
      )}
    </div>
  )
}
