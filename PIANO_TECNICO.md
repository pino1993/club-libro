# 📚 Club del Libro — Piano Tecnico (v3)

PWA mobile-first, **costo zero**, per 15–20 membri: proposte, estrazione a eliminazione, avanzamento lettura, incontri, votazioni (a freddo / finale) e controlli admin.
Lancio: **primi di gennaio 2027**. Mockup grafico: [design/mockup.html](./design/mockup.html).

---

## 0. Decisioni chiave

| # | Tema | Scelta | Perché |
|---|---|---|---|
| 1 | Login | **Google (principale) + codice OTP via email (alternativa)** | Google = un tocco. L'OTP copre chi non ha un account Google e i casi in cui su iPhone il ritorno da Google non arriva alla PWA installata. Niente magic link (su iOS si apre in Safari, fuori dalla PWA). |
| 2 | Email | **SMTP custom gratuito** (Brevo o Gmail con password per le app) | L'SMTP integrato di Supabase invia pochissime email/ora. |
| 3 | Estrazione | **Sorteggio in una funzione Postgres (RPC)**; l'animazione mostra solo il risultato | Non manipolabile dal browser, atomico. |
| 4 | Eliminazione | **Storico `draws`** + parametro admin `turni_attesa` | Niente flag da resettare, storico verificabile, regola configurabile. |
| 5 | Modalità estrazione | **Configurabile dall'admin**: `libera` o `alternata` (mese breve / mese libero) | Richiesta del club. |
| 6 | Admin | **Ruolo e stato non modificabili dall'utente** (privilegi di colonna) | Altrimenti chiunque potrebbe farsi admin da solo. |
| 7 | Regole | **Vincoli a DB** (indici unici, check, trigger) + controlli nel form | Valgono anche se si bypassa la UI. |
| 8 | Fasi di voto | **Bloccate da RLS/trigger**; voti altrui nascosti fino a fine fase | Niente voti fuori fase né influenze sul voto a freddo. |
| 9 | Schema | **Migrazioni SQL versionate** (Supabase CLI), sviluppo in locale | Riproducibile, testabile, ripristinabile. |
| 10 | Free tier | **Keep-alive settimanale + backup mensile** (GitHub Actions) | Supabase Free va in pausa dopo ~7 giorni e non ha backup. |
| 11 | Grafica | **Design system "Salotto letterario"** (sez. 5) | Identità coerente con il tema, leggibile, accessibile. |

---

## 1. Stack

| Livello | Scelta | Note |
|---|---|---|
| Frontend | **React 19 + Vite 8 + TypeScript** | |
| UI | **Tailwind CSS v4** (token in CSS con `@theme`, sez. 5.9) + primitive accessibili **Radix UI** | Dialog, slider, switch, toast già accessibili. |
| Icone | **Lucide** (licenza ISC) | `book-open`, `bookmark`, `wine`, `calendar`, `sparkles`… |
| Animazioni | **Motion** (ex Framer Motion) + `canvas-confetti` | Rispettano `prefers-reduced-motion`. |
| Font | **Fraunces** + **Inter** (Google Fonts, OFL) via `@fontsource` | Self-hosted, cache offline nella PWA. |
| Routing | React Router | |
| Dati/cache | **TanStack Query** + `@supabase/supabase-js` | |
| Validazione | Zod | |
| PWA | **vite-plugin-pwa** (Workbox) | |
| Backend | Supabase Free: Postgres, Auth, RLS, Realtime, Storage, Edge Functions | |
| Auth | Supabase Auth: provider **Google** + **Email OTP**, `flowType: 'pkce'` | |
| Tipi DB | `supabase gen types typescript` | |
| Libri | Google Books API (chiave **obbligatoria**) via **Edge Function** + fallback **Open Library** (senza chiave) | La chiave non finisce mai nel bundle. |
| Hosting | Vercel Hobby (alternativa Netlify Free) | Deploy da GitHub, preview per PR. |
| Test | Vitest, **pgTAP** (RLS e funzioni SQL), Playwright (smoke) | |
| CI | GitHub Actions: lint, typecheck, test, keep-alive, backup | |

Variabili d'ambiente (in locale: `.env.local`, ignorato da git; valori stampati da `npx supabase status`):
```
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...        # pubblica, protetta da RLS
# Solo Edge Functions / GitHub Secrets, MAI nel frontend:
SUPABASE_SERVICE_ROLE_KEY=...
SUPABASE_DB_URL=...               # per il backup
GOOGLE_BOOKS_API_KEY=...
# Nella dashboard Supabase (Auth → Providers), non nel repo:
GOOGLE_OAUTH_CLIENT_ID / SECRET, credenziali SMTP
```

Struttura repo:
```
club-libro/
├─ design/mockup.html             # riferimento visivo
├─ src/
│  ├─ app/router.tsx              # rotte + guardie (RequireMember, RequireAdmin, GuestOnly)
│  ├─ auth/ (AuthProvider, useAuth, guards)
│  ├─ pages/ (Login, Attesa, Home, Proposte, admin/Membri…)
│  ├─ hooks/ (useTurniAttesa…)
│  ├─ ui/ (Button, Card, BookCover, Avatar, Input, AppShell…)  # design system
│  ├─ lib/supabase.ts, lib/database.types.ts, lib/errori.ts (codici Postgres → messaggi)
│  └─ styles/tokens.css
├─ supabase/
│  ├─ migrations/  tests/  seed.sql  templates/codice.html (email OTP)
│  └─ functions/
│     ├─ _shared/libri.ts         # mapping Google Books / Open Library, TS puro usato da Deno e Vite
│     └─ cerca-libri/             # solo membri attivi; Google Books → fallback Open Library
├─ tests/e2e/                     # Playwright
└─ .github/workflows/ (ci.yml, keepalive.yml, backup.yml)
```

---

## 2. Modello dati (Postgres)

Convenzioni: PK `uuid`, `timestamptz` (UI in `Europe/Rome`), `created_at default now()`, nessun DELETE fisico dei membri, `check` al posto di testo libero.

### 2.1 Tabelle

**`profiles`** — creato da trigger su `auth.users` (nome e avatar presi da Google se disponibili)
- `id uuid PK → auth.users.id`, `nome text not null`, `avatar_url text`
- `ruolo text check (ruolo in ('membro','admin')) default 'membro'`
- `stato text check (stato in ('in_attesa','attivo','disattivo')) default 'in_attesa'`
- `created_at`

**`club_settings`** — una sola riga, modificabile solo dall'admin
- `id int PK check (id = 1)`
- `modalita_estrazione text check (in ('libera','alternata')) default 'libera'`
- `categoria_iniziale text check (in ('breve','libero')) default 'breve'` (primo turno in modalità alternata)
- `turni_attesa int check (turni_attesa >= 0) default 1`
- `nome_club text`, `updated_at`, `updated_by`

**`books`** — proposta, poi libro letto
- `id`, `titolo`, `autore`, `pagine int check (pagine > 0)`, `copertina_url`, `google_books_id`, `open_library_id`
- `categoria text check (categoria in ('breve','libero'))` + `check (categoria <> 'breve' or pagine <= 250)`
- `proposto_da uuid → profiles.id`
- `stato text check (stato in ('proposto','in_lettura','letto','ritirato')) default 'proposto'`
- `created_at`
- Indici: `unique (proposto_da, categoria) where stato = 'proposto'` (max 1 breve + 1 libero attivi); `unique ((true)) where stato = 'in_lettura'` (un solo libro in lettura)

**`draws`** — un record = un turno di estrazione
- `id`, `turno int generated always as identity`
- `book_id → books.id`, `vincitore_id → profiles.id`, `categoria`, `modalita`
- `esclusi uuid[]`, `candidati uuid[]` (snapshot per trasparenza)
- `eseguita_da → profiles.id`, `forzata boolean default false`, `created_at`

```sql
-- Membri in attesa = vincitori delle ultime `turni_attesa` estrazioni
create function membri_in_attesa() returns setof uuid language sql stable as $$
  select vincitore_id from draws order by turno desc
  limit (select turni_attesa from club_settings where id = 1)
$$;
```

**`meetings`**
- `id`, `book_id → books.id`, `data_ora timestamptz`, `luogo`, `note_extra` (abbinamento cibo/vino)
- `fase text check (fase in ('programmato','voto_freddo','voto_finale','concluso')) default 'programmato'` — avanza solo in avanti (trigger)

**`meeting_attendance`** — `meeting_id`, `user_id`, `presente boolean`, `updated_at`; PK `(meeting_id, user_id)`

**`reading_progress`** — `user_id`, `book_id`, `percentuale int check (0..100)`, `pagina int check (>= 0)`, `updated_at`; PK `(user_id, book_id)`. Il segnalibro si sposta a pagine e salva entrambi i valori (percentuale per difetto, usata da barre e promemoria); la `pagina` vale solo se concorda con la percentuale (`src/lib/segnalibro.ts`).

**`reviews`** — `meeting_id`, `user_id`, `voto_freddo smallint check (1..5)`, `voto_finale smallint check (1..5)`, `commento`, `citazione`, `updated_at`; PK `(meeting_id, user_id)`. Vota anche il proponente.

### 2.2 Viste / funzioni di lettura (`security definer`)
- `meeting_summary(meeting_id)`: medie a freddo e finale, scarto per membro, n. votanti; **singoli voti visibili solo a fase chiusa**.
- `classifica()`: libri letti per media finale.
- `profilo_stats(user_id)`: proposte, voti dati, media ricevuta.

### 2.3 RPC (solo admin, `security definer`, transazione unica)
```sql
create function conferma_estrazione() returns draws ...
--  1. chiamante admin; nessun libro 'in_lettura'
--  2. esclusi := membri_in_attesa()
--  3. categoria_turno := null ('libera') | opposta all'ultima draw ('alternata', o categoria_iniziale)
--  4. candidati := proposte di membri attivi, non esclusi, della categoria del turno
--  5. nessun candidato → errore esplicito (l'admin forza un libro o cambia modalità)
--  6. vincitore := random() con FOR UPDATE; books → 'in_lettura'; insert draws
create function forza_libro_del_mese(p_book_id uuid) returns draws ...  -- forzata = true
create function chiudi_libro_corrente() returns void ...                 -- in_lettura → letto
create function avanza_fase(p_meeting_id uuid) returns text ...          -- programmato → voto_freddo → voto_finale → concluso
```
Il client chiama `supabase.rpc('conferma_estrazione')`, riceve il vincitore e **poi** avvia l'animazione fino a quel risultato.

---

## 3. Autenticazione e sicurezza

### 3.1 Login
- **Google**: progetto Google Cloud (lo stesso della chiave Books) → schermata di consenso **pubblicata** (in "Test" i token scadono dopo 7 giorni), scope solo `openid email profile` (nessuna verifica Google richiesta; serve solo se si aggiunge il logo). Redirect URI: `https://<progetto>.supabase.co/auth/v1/callback`.
- **Email OTP**: template `supabase/templates/codice.html` con `{{ .Token }}` (codice a 6 cifre) invece del link; in produzione va incollato in Auth → Email Templates (Magic Link e Confirm signup).
- Supabase → *URL Configuration*: Site URL di produzione + URL di preview Vercel (`https://*-<team>.vercel.app/**`).
- Stessa email con i due metodi = stesso utente (collegamento automatico delle identità).
- Login con `redirect` a pagina intera (no popup: bloccati nella PWA iOS).

### 3.2 RLS
```sql
create function is_admin() returns boolean language sql stable security definer as $$
  select exists (select 1 from profiles where id = auth.uid() and ruolo = 'admin' and stato = 'attivo') $$;
create function is_member() returns boolean ... -- stato = 'attivo'
revoke update (ruolo, stato) on profiles from authenticated;
```

| Tabella | SELECT | INSERT/UPDATE | DELETE |
|---|---|---|---|
| profiles | membri attivi (chi è in attesa vede solo sé) | utente: `nome`, `avatar_url` propri; admin: tutto | — |
| club_settings | membri attivi | admin | — |
| books | membri attivi | membro: proprie proposte `proposto`, **solo se non in `membri_in_attesa()`**; admin: tutto | admin, o membro su proprie `proposto` |
| draws | membri attivi | solo via RPC | — |
| meetings | membri attivi | admin | admin |
| meeting_attendance / reading_progress | membri attivi | solo la propria riga | — |
| reviews | solo la propria riga (aggregati via funzione) | propria riga, nella fase giusta (trigger) | — |

**Accesso su approvazione**: chiunque può autenticarsi, ma il profilo nasce `in_attesa` e non vede nulla finché un admin non lo attiva. Il primo admin si imposta da SQL editor.

---

## 4. Schermate

**P0** = per il lancio · **P1** = subito dopo · **P2** = se avanza tempo.

| Pr. | Schermata | Contenuto |
|---|---|---|
| P0 | Login | "Continua con Google" + "Ricevi un codice via email". Pagina "In attesa di approvazione" per i nuovi. |
| P0 | Home "Libro del mese" | Copertina grande, titolo, autore, proponente/moderatore; **invito all'incontro** (data, luogo, abbinamento) con **Ci sono / Non ci sono**; **segnalibro** di avanzamento personale + avanzamento degli altri. |
| P0 | Proposte | Ricerca (Edge Function → Google Books, fallback Open Library, inserimento manuale); categoria proposta da `pagine`; i 2 slot "breve"/"libero" mostrati come segnaposto sullo scaffale; banner "in attesa per N turni". |
| P0 | Estrazione | Modalità e categoria del turno; **scaffale dei candidati** con gli esclusi in grigio; admin: "Conferma estrazione ufficiale" (conferma) → animazione → coriandoli. Esito in tempo reale per tutti (Realtime). |
| P0 | Votazione | Voto a freddo / finale (1–5 interi) + commento o citazione, abilitati da `meetings.fase`; riepilogo medie e "chi ha cambiato idea" a fase chiusa; live con Realtime. |
| P0 | Admin ⚙️ (contestuale) | Impostazioni club (modalità, categoria iniziale, turni di attesa); membri (approva/disattiva); proposte (modifica/ritira/inserisci per conto di); estrazione (conferma/forza); incontro (crea/modifica, "Fase successiva"). |
| P1 ✅ | Archivio | "La nostra libreria" (`/libreria`): classifica per media voti (rpc `classifica`), dettaglio `/libreria/:id` che riusa il riepilogo dell'incontro (medie, citazioni). |
| P1 ✅ | Profilo | `/profilo` (avatar nell'header): "tessera del club" con statistiche, proprie proposte con media, scelta tema Automatico/Giorno/Notte, guida installazione, esci. |
| P2 ✅ | Extra | Web Push (iOS ≥ 16.4, solo PWA installata); citazione condivisibile come immagine per WhatsApp. |

Navigazione: **tab bar in basso** a 4 voci — Home · Proposte · Incontro · Libreria — con l'ingranaggio ⚙️ nell'header solo per gli admin.

---

## 5. Design: "Salotto letterario"

### 5.1 Concept
Una serata in libreria: carta avorio, inchiostro, velluto bordeaux, rilegature verde biblioteca e dettagli in foglia d'oro. Caldo e intimo come un club tra amici, mai "gestionale". Ogni elemento riprende un oggetto del lettore: **segnalibro** (avanzamento), **scaffale** (proposte, estrazione, archivio), **biglietto d'invito** (incontro), **pagina con citazione** (voto finale).

### 5.2 Palette

| Token | Chiaro ("giorno") | Scuro ("lettura notturna") | Uso |
|---|---|---|---|
| `paper` | `#F7F1E6` | `#1A1512` | sfondo |
| `surface` | `#FFFBF4` | `#241D19` | card |
| `ink` | `#2A211C` | `#F1E7D6` | testo principale |
| `ink-muted` | `#7A6A5C` | `#B3A390` | testo secondario |
| `wine` | `#7B2D3B` | `#C9607A` | primario: pulsanti, segnalibro |
| `library` | `#2F4A3F` | `#7FA894` | secondario: categoria "libero", conferme |
| `gold` | `#C49A3A` | `#E0BC62` | accento: stelle, vincitore, dettagli |
| `line` | `#E6DCCB` | `#3A2F28` | bordi, divisori |

Contrasto: testo `ink` su `paper` ≈ 14:1, bianco su `wine` ≈ 9:1 (AA ampiamente rispettato). Il bordeaux richiama anche l'abbinamento vino delle serate.
Categorie: **breve** = `gold` (etichetta "≤ 250 pag."), **libero** = `library`.

### 5.3 Tipografia
- **Fraunces** (serif con carattere "editoriale"): titoli, titoli dei libri, numeri dei voti, citazioni in *corsivo*.
- **Inter**: interfaccia, testi, pulsanti.
- Scala: 32 / 24 / 20 / 17 (body) / 14 / 12. Body minimo 16–17 px (niente zoom automatico su iOS negli input).

### 5.4 Forme e superfici
- Angoli 16 px (card), 999 px (pulsanti e chip). Copertine 2:3 con angoli 4 px e **ombra "dorso"** a sinistra.
- Texture carta leggerissima (SVG noise inline, < 1 KB), nessuna immagine pesante.
- Ombre calde (`rgba(42,33,28,.08)`), mai grigie e fredde.
- Spaziatura su griglia 4 px; target tattili ≥ 44 px.

### 5.5 Componenti firma
| Componente | Descrizione |
|---|---|
| `BookCover` | Copertina reale (Google/Open Library) o, se manca, copertina generata: tela colorata con titolo in Fraunces e filetto oro. |
| `Bookmark` (avanzamento) | Slider a forma di nastro segnalibro bordeaux che scende lungo il bordo della pagina; sotto, gli avatar degli altri membri sulla stessa "riga di lettura". |
| `InviteCard` (incontro) | Biglietto d'invito con bordo perforato, data in grande in Fraunces, luogo e abbinamento 🍷; due pulsanti grandi "Ci sono / Non ci sono". |
| `Shelf` (proposte/estrazione) | Dorsi di libri colorati in fila su uno scaffale in legno stilizzato; gli esclusi sono "impolverati" (desaturati, con badge "torna tra N turni"). |
| `DrawAnimation` | Una luce dorata scorre sui dorsi, rallenta e si ferma sul vincitore, che **esce dallo scaffale** e si gira mostrando la copertina; coriandoli oro/bordeaux. Con riduzione movimento: rivelazione diretta in dissolvenza. |
| `RatingInk` (voto) | 5 stelle in foglia d'oro, grandi (48 px), con micro-animazione "timbro". Voto a freddo con stelle vuote tratteggiate; finale piene. |
| `QuoteCard` | Pagina con virgolette grandi in oro, citazione in Fraunces corsivo e firma del membro. |
| `EmptyState` | Illustrazioni line-art monocromatiche (unDraw ricolorate in `wine`, licenza gratuita) con frasi a tema: "Lo scaffale è vuoto… proponi il primo libro!". |

### 5.6 Microcopy e tono
Caldo e complice, in seconda persona: "Ci sei giovedì?", "Sei a pagina 120 di 230 — ottimo ritmo!", "Il destino ha scelto…", "Voto a freddo: d'istinto, prima di parlarne".

### 5.7 Identità e icona
- Logo: libro aperto stilizzato con un **nastro segnalibro bordeaux** che scende dal centro e una piccola stella oro.
- Icona PWA: fondo `wine`, libro aperto in `paper`, nastro `gold`; versione `maskable` con area di sicurezza dell'80%.
- `theme_color` `#7B2D3B`, `background_color` `#F7F1E6`; splash iOS con logo centrato su carta.

### 5.8 Movimento e accessibilità
- Transizioni brevi (150–250 ms, ease-out); animazione di estrazione ~4 s.
- `prefers-reduced-motion` → niente coriandoli né rotazioni.
- Tema scuro automatico (`prefers-color-scheme`) + interruttore nel profilo.
- Etichette ARIA su slider e stelle; mai solo il colore per indicare uno stato (icona + testo).

### 5.9 Token Tailwind v4 (estratto)
Tailwind v4 non usa più `tailwind.config.ts`: i token stanno in CSS (`src/styles/tokens.css`).
```css
:root { --paper:#F7F1E6; --wine:#7B2D3B; /* … */ }
.dark { --paper:#1A1512; --wine:#C9607A; /* … */ }
@theme inline {
  --color-paper: var(--paper); --color-wine: var(--wine); /* … ink, ink-muted, library, gold, line */
  --font-serif: 'Fraunces Variable', Georgia, serif;
  --font-sans: 'Inter Variable', system-ui, sans-serif;
  --radius-card: 1.25rem;
  --shadow-book: 0 1px 2px rgb(42 33 28 / .12), 0 8px 24px -8px rgb(42 33 28 / .35);
}
```
Le variabili CSS in `styles/tokens.css` cambiano con `.dark`, così ogni componente supporta i due temi senza duplicazioni.

---

## 6. PWA
- ✅ `vite-plugin-pwa`, `registerType: 'prompt'`: barra "È uscita una nuova versione dell'app" con **Aggiorna** (`src/ui/AvvisiApp.tsx`).
- Icone: sorgente `public/favicon.svg`; PNG/ICO generati con `npm run icons` (`pwa-assets.config.ts`, preset minimal-2023) e committati. Manifest con icone elencate a mano in `vite.config.ts`.
- iOS: `apple-touch-icon` 180 px e meta `apple-mobile-web-app-*` in `index.html`; guida "Condividi → Aggiungi alla schermata Home" nel Profilo (nascosta se già installata).
- Service worker (solo build, non in dev): precache della shell e dei font **solo latin** (~750 KB); Supabase non in cache (network-only); striscia "Sei senza rete" quando offline.
- Tema scuro: `src/lib/tema.ts` (localStorage `tema` = `chiaro`/`scuro`, assente = di sistema) + script inline in `index.html` che applica `.dark` prima del primo paint: le due regole vanno tenute allineate.
- Rewrite SPA `/* → /index.html` su Vercel.
- ✅ **Web Push** (P2): service worker custom `src/sw.ts` (`strategies: 'injectManifest'`, tsconfig a parte `tsconfig.sw.json`). Iscrizione dal Profilo (`src/lib/push.ts` → RPC `salva_push`/`rimuovi_push`, tabella `push_subscriptions`). Il client manda solo l'evento (`avvisa('estrazione' | 'incontro' | 'fase' | 'nuovo_socio')`) alla Edge Function `notifica`, che verifica chi chiama, legge testi e destinatari dal DB (`_shared/notifiche.ts`), invia con `web-push` e cancella le iscrizioni scadute (404/410). Eventi: estrazione ufficiale, incontro fissato/modificato, apertura voto a freddo/finale, nuovo socio in attesa (solo admin). Su iPhone funziona solo con la PWA installata (iOS ≥ 16.4).
  - Setup una tantum: `npx web-push generate-vapid-keys`; `npx supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=…`; env Vercel `VITE_VAPID_PUBLIC_KEY` (stessa chiave pubblica) + redeploy; `npx supabase functions deploy notifica`. Senza chiavi la funzione risponde 503 e l'app continua a funzionare.
  - ✅ **Promemoria giornalieri**: `pg_cron` (17:00 UTC) → `avvia_promemoria()` → `pg_net` → Edge Function `promemoria` (`verify_jwt = false`, segreto nel Vault). I destinatari li decide `promemoria_da_inviare()`: *presenza* 7, 3 e 1 giorno prima dell'incontro a chi non ha risposto; *segnalibro* ogni 7 giorni senza aggiornamenti, sotto il 100% e fino all'incontro.
  - Setup promemoria: `npx supabase functions deploy promemoria` e, una volta per ambiente, `select vault.create_secret('https://<ref>.supabase.co', 'promemoria_url');` (senza, il job non fa nulla). Esiti: log della funzione e `net._http_response`.
- ✅ **Aggiungi al calendario** (P2): nell'invito, finché la fase è `programmato`, link a Google Calendar o file `.ics` (iPhone / Outlook) da `src/lib/calendario.ts`. L'evento dura 2 ore; se l'admin cambia la data va aggiunto di nuovo.
- ✅ **Cartolina citazione** (P2): `src/lib/cartolina.ts` disegna su canvas un PNG 1080×1350 (bordò, oro, Fraunces corsivo, corpo adattato alla lunghezza) e lo passa al menu di condivisione del telefono (`navigator.share` con file → WhatsApp); se non è supportato, lo scarica. Pulsante "Condividi" su ogni citazione del riepilogo (Incontro e Libreria).

---

## 7. Qualità e operatività
- **Locale**: `supabase start` (Docker) + `seed.sql` (4 membri, 8 proposte, 1 incontro).
- **pgTAP**: limite 1 breve + 1 libero; breve > 250 pag. rifiutato; con `turni_attesa = 2` il vincitore rientra alla terza estrazione e non può proporre nel frattempo; alternanza in modalità `alternata`; errore senza candidati; non-admin non estrae né cambia `club_settings`; voto fuori fase o fuori scala (0, 6) rifiutato; un membro non cambia `ruolo`/`stato`; utente `in_attesa` non legge nulla.
- **Vitest** (`npm test`): mapping Google Books / Open Library → libro (pagine mancanti, copertina http→https), calcolo categoria, testi delle notifiche, a capo e troncamento della cartolina.
- **Playwright** (`npm run test:e2e`, richiede `supabase start`): login OTP con codice letto da Mailpit → proposta manuale sullo scaffale → ritiro, su viewport iPhone 13. `mese.spec.ts`: ciclo completo con due browser (admin + membro): estrazione vista in diretta, invito, presenza, voto a freddo e finale, riepilogo, chiusura, poi Libreria, Profilo e tema Notte persistente dopo il reload. Ogni run consuma un libro del seed: `supabase db reset` ogni ~6 run o dopo un run fallito. Riusa il dev server sulla 5173 (Vite 8 non ne avvia due per progetto).
- **Realtime**: in pubblicazione `books`, `draws`, `meetings`, `meeting_attendance`, `reading_progress`, `club_settings`. `reviews` esclusa (RLS nasconde i voti altrui): i conteggi arrivano da `meeting_stats` ogni 15 s. `useRealtime` invalida le query anche al `SUBSCRIBED`, per recuperare modifiche avvenute prima dell'iscrizione.
- **Deploy**: il push su GitHub ridistribuisce solo il frontend (Vercel). DB e funzioni da CLI: `npx supabase db push --remote` e `npx supabase functions deploy cerca-libri` (e `notifica`, `promemoria`). Nel progetto cloud mancano i grant di default a `authenticated` **e a `service_role`**: ogni nuova tabella va concessa esplicitamente in migrazione (vedi `20261216220000_grants_authenticated.sql` e `20261224100000_grants_service_role.sql`). In locale i grant ci sono già, quindi il problema si vede solo in produzione. Google OAuth resta in modalità "Test": ogni Gmail va aggiunta come test user.
- **Lezione appresa**: `random()` dentro una `WHERE` viene rivalutato per riga (sorteggio non uniforme, a volte nessun vincitore). Va calcolato una volta in una variabile (`20261216232000_fix_sorteggio.sql`).
- **CI**: lint + typecheck + test su ogni PR; deploy Vercel automatico; `supabase db push` su merge in `main`.
- **Keep-alive**: `.github/workflows/keep-alive.yml` (lun e gio) chiama `rpc/ping`; secrets `SUPABASE_URL` e `SUPABASE_ANON_KEY`.
- **Backup**: workflow mensile `supabase db dump` come artifact.
- **Privacy**: solo nome, email, avatar; nessun tracking.

---

## 8. Roadmap (16 dic → lancio inizio gennaio)

| Periodo | Obiettivo | Definition of done |
|---|---|---|
| 16–20 dic | Setup, design system, schema | Repo, Vite+TS+Tailwind con token e font, componenti base (`Button`, `Card`, `BookCover`); Supabase locale, migrazioni + RLS + seed, pgTAP verdi; progetto Google Cloud (OAuth + chiave Books); SMTP configurato. |
| 21–24 dic | Auth + Proposte ✅ (preview da fare) | Login Google + OTP, approvazione membri, Edge Function ricerca libri, proposte con limiti e scaffale. Deploy di preview. |
| 27–30 dic | Estrazione + Incontro + Voti ✅ | RPC estrazione + animazione, invito con presenze, segnalibro, fasi di voto, riepilogo, Realtime. |
| 31 dic–3 gen | ✅ PWA + prova generale (+ Libreria e Profilo anticipati) | Icone, manifest, SW, tema scuro; installazione su iPhone e Android **con login Google provato dalla PWA installata**; prova completa con i 4 membri; reset dati di prova. |
| Primi di gennaio | 🚀 Lancio | Link sul gruppo WhatsApp, approvazioni, proposte, **prima estrazione ufficiale**. Poi P2 (Web Push, citazione condivisibile). |

---

## 9. Regole del club (decise)
1. **Modalità estrazione** scelta dall'admin: `libera` o `alternata` (mese breve / mese libero).
2. **Attesa del vincitore**: per `turni_attesa` turni non propone e le sue proposte restanti non partecipano (un solo parametro).
3. Le **proposte non estratte** restano in gara.
4. **Voti** interi 1–5; vota anche il proponente.
5. I **nuovi membri** propongono subito e partecipano alla prossima estrazione.

---

## 10. Costi (dicembre 2026, 15–20 membri) — **0 €/mese**

| Servizio | Limiti gratuiti principali | Uso stimato | Esito |
|---|---|---|---|
| Supabase Free | 2 progetti, DB 500 MB, Storage 1 GB, egress ~5 GB/mese, 50.000 MAU, 500.000 invocazioni Edge, 200 connessioni Realtime | DB < 10 MB, 20 MAU | ✅ |
| Vercel Hobby | 100 GB traffico, 1M richieste, solo uso non commerciale | pochi MB/mese, club tra amici | ✅ (Netlify Free come alternativa) |
| Google Cloud (OAuth + Books API) | login Google gratuito; Books ~1.000 richieste/giorno con chiave | solo ricerche proposte | ✅ |
| Brevo Free / Gmail SMTP | 300 / ~500 email al giorno | qualche codice OTP al giorno | ✅ |
| Open Library | gratuita, senza chiave | fallback | ✅ |
| GitHub Actions | illimitato (pubblico) / 2.000 min/mese (privato) | < 200 min/mese | ✅ |
| Font, icone, illustrazioni | Fraunces/Inter (OFL), Lucide (ISC), unDraw (gratuita) | — | ✅ |

Limiti gestiti: pausa per inattività (keep-alive), nessun backup (dump mensile), 2 progetti (sviluppo in locale), egress (copertine da URL esterni, avatar ridotti a 256 px), mittente email (avvisare di controllare lo spam al primo accesso), dominio (`*.vercel.app` gratuito; personalizzato ~10 €/anno opzionale).
