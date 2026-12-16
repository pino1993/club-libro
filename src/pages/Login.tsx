import { BookOpen, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { messaggioErrore } from '../lib/errori'
import { supabase } from '../lib/supabase'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'

function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8l3.7-2.8z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" />
    </svg>
  )
}

// Il login via email/codice richiede un SMTP: in produzione è spento finché non lo configuriamo.
const LOGIN_EMAIL = import.meta.env.VITE_LOGIN_EMAIL === 'true'

export default function Login() {
  const [email, setEmail] = useState('')
  const [codice, setCodice] = useState('')
  const [fase, setFase] = useState<'email' | 'codice'>('email')
  const [busy, setBusy] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)

  async function run(fn: () => Promise<{ error: unknown }>) {
    setBusy(true)
    setErrore(null)
    const { error } = await fn()
    setBusy(false)
    if (error) setErrore(messaggioErrore(error))
    return !error
  }

  async function google() {
    // Redirect a pagina intera: i popup sono bloccati nella PWA installata su iOS.
    await run(() => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } }))
  }

  async function inviaCodice(e: FormEvent) {
    e.preventDefault()
    if (await run(() => supabase.auth.signInWithOtp({ email: email.trim() }))) setFase('codice')
  }

  async function verifica(e: FormEvent) {
    e.preventDefault()
    await run(() => supabase.auth.verifyOtp({ email: email.trim(), token: codice.trim(), type: 'email' }))
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6 py-12">
      <header className="flex flex-col items-center gap-4 text-center">
        <div className="grid size-20 place-items-center rounded-full bg-wine text-surface shadow-book">
          <BookOpen size={36} strokeWidth={1.5} aria-hidden />
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.25em] text-gold uppercase">Benvenuti al</p>
          <h1 className="mt-1 text-4xl font-semibold">Club del Libro</h1>
          <p className="mt-3 font-serif text-ink-muted italic">Un libro al mese, una sera insieme.</p>
        </div>
      </header>

      <section className="flex flex-col gap-5 rounded-card border border-line bg-surface p-6 shadow-sm">
        {fase === 'email' ? (
          <>
            <Button variant="secondary" onClick={google} disabled={busy}>
              <GoogleLogo /> Continua con Google
            </Button>
            {LOGIN_EMAIL && (
              <>
                <div className="flex items-center gap-3 text-xs text-ink-muted" aria-hidden>
                  <span className="h-px flex-1 bg-line" /> oppure <span className="h-px flex-1 bg-line" />
                </div>
                <form onSubmit={inviaCodice} className="flex flex-col gap-4">
                  <Input
                    label="La tua email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nome@esempio.it"
                  />
                  <Button type="submit" disabled={busy}>
                    <Mail size={18} aria-hidden /> Ricevi un codice via email
                  </Button>
                </form>
              </>
            )}
          </>
        ) : (
          <form onSubmit={verifica} className="flex flex-col gap-4">
            <p className="text-sm text-ink-muted">
              Ti abbiamo scritto a <strong className="text-ink">{email}</strong>. Inserisci il codice di 6 cifre.
            </p>
            <Input
              label="Codice"
              name="codice"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={codice}
              onChange={(e) => setCodice(e.target.value.replace(/\D/g, ''))}
              className="text-center font-mono text-2xl tracking-[0.5em]"
            />
            <Button type="submit" disabled={busy || codice.length !== 6}>
              Entra nel club
            </Button>
            <Button type="button" variant="ghost" onClick={() => { setFase('email'); setCodice('') }}>
              Usa un'altra email
            </Button>
          </form>
        )}
        {errore && (
          <p role="alert" className="rounded-xl bg-wine/10 px-4 py-3 text-sm text-wine">
            {errore}
          </p>
        )}
      </section>
    </main>
  )
}
