import { Link } from 'react-router'

export default function Termini() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-4 px-6 py-12">
      <h1 className="text-3xl font-semibold">Termini di servizio</h1>
      <p className="font-serif text-ink-muted italic">Club del Libro è un'app privata, gratuita e senza scopo di lucro.</p>
      <h2 className="mt-4 text-xl font-semibold">Chi può usarla</h2>
      <p>
        L'app è pensata per i soci del club. Dopo l'accesso con Google il tuo profilo resta in attesa finché
        l'amministratore non lo approva.
      </p>
      <h2 className="mt-4 text-xl font-semibold">Come usarla</h2>
      <p>
        Usa l'app con rispetto verso gli altri soci: libri proposti, commenti e citazioni sono visibili al gruppo.
        L'amministratore può rimuovere contenuti o disattivare un profilo.
      </p>
      <h2 className="mt-4 text-xl font-semibold">Nessuna garanzia</h2>
      <p>
        Il servizio è offerto così com'è, senza garanzie di continuità. Può essere modificato o sospeso in qualsiasi
        momento.
      </p>
      <p className="mt-4">
        <Link to="/privacy" className="underline">
          Informativa sulla privacy
        </Link>
      </p>
    </main>
  )
}
