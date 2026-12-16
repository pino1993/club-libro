export default function Privacy() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-4 px-6 py-12">
      <h1 className="text-3xl font-semibold">Privacy</h1>
      <p className="font-serif text-ink-muted italic">Club del Libro è un'app privata per un gruppo ristretto di amici.</p>
      <h2 className="mt-4 text-xl font-semibold">Quali dati raccogliamo</h2>
      <p>
        Quando accedi con Google riceviamo solo nome, indirizzo email e foto del profilo. Aggiungiamo ciò che inserisci
        tu: libri proposti, presenze agli incontri e voti.
      </p>
      <h2 className="mt-4 text-xl font-semibold">Come li usiamo</h2>
      <p>
        I dati servono solo a far funzionare il club: riconoscerti, mostrare il tuo nome agli altri membri e gestire
        estrazioni, incontri e voti. Non facciamo pubblicità, non usiamo strumenti di tracciamento e non cediamo i dati a
        terzi.
      </p>
      <h2 className="mt-4 text-xl font-semibold">Dove sono conservati</h2>
      <p>I dati sono ospitati su Supabase, in un data center nell'Unione Europea, e accessibili solo ai membri approvati.</p>
      <h2 className="mt-4 text-xl font-semibold">Cancellazione</h2>
      <p>Per vedere o cancellare i tuoi dati, scrivi all'amministratore del club.</p>
    </main>
  )
}
