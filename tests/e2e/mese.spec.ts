import { expect, test } from '@playwright/test'
import { entra } from './login'

// Ciclo completo di un mese: estrazione (vista in diretta da un altro membro) → incontro → voti → riepilogo → chiusura.
// Parte da uno stato senza libro in lettura (seed o fine del run precedente) e ci ritorna; se si interrompe a metà: `supabase db reset`.
test('estrazione, incontro e voti fino alla chiusura del libro', async ({ browser }) => {
  const giulia = await (await browser.newContext()).newPage()
  const marco = await (await browser.newContext()).newPage()
  await entra(giulia, 'giulia@club.test')
  await entra(marco, 'marco@club.test')

  await marco.getByRole('link', { name: 'Estrazione' }).click()
  await expect(marco.getByRole('heading', { name: 'Estrazione' })).toBeVisible()

  await giulia.getByRole('link', { name: 'Estrazione' }).click()
  // Senza turni di pausa il vincitore (casuale) può continuare a proporre negli altri test.
  await giulia.getByLabel('Turni di pausa per chi vince').fill('0')
  await giulia.getByRole('button', { name: 'Salva regole' }).click()
  await expect(giulia.getByText('Regole salvate.')).toBeVisible()
  await giulia.getByRole('button', { name: 'Conferma estrazione ufficiale' }).click()
  await expect(giulia.getByText('Il libro del mese è…')).toBeVisible({ timeout: 10_000 })
  const titolo = (await giulia.getByRole('heading', { level: 1 }).textContent())!.trim()

  // Realtime: Marco vede lo stesso risultato senza ricaricare.
  await expect(marco.getByText('Il libro del mese è…')).toBeVisible({ timeout: 10_000 })
  await expect(marco.getByRole('heading', { level: 1 })).toHaveText(titolo)

  // Segnalibro a pagine: i tocchi ravvicinati su + arrivano tutti al database.
  await marco.getByRole('link', { name: 'Home' }).click()
  const salvato = marco.waitForResponse(
    (r) => r.url().includes('/reading_progress') && r.request().method() === 'POST' && r.request().postDataJSON().pagina === 3,
  )
  for (let i = 0; i < 3; i++) await marco.getByRole('button', { name: 'Una pagina avanti' }).click()
  expect((await salvato).ok()).toBe(true)
  await marco.reload()
  await expect(marco.getByText(/pagina 3 di \d+/)).toBeVisible()
  // L'admin fissa l'incontro; Marco risponde all'invito.
  await giulia.getByRole('link', { name: 'Incontro' }).click()
  await giulia.getByLabel('Data e ora').fill('2027-01-20T21:00')
  await giulia.getByLabel('Luogo').fill('Da Giulia')
  await giulia.getByRole('button', { name: 'Invia invito' }).click()
  await expect(giulia.getByText('Da Giulia')).toBeVisible()

  await marco.getByRole('link', { name: 'Incontro' }).click()
  await marco.getByRole('button', { name: 'Ci sono', exact: true }).click()
  await expect(giulia.getByText('Ci saranno · 1')).toBeVisible({ timeout: 10_000 })

  // Voto a freddo e voto finale.
  await giulia.getByRole('button', { name: /Fase successiva: Voto a freddo/ }).click()
  await expect(marco.getByRole('heading', { name: 'Il tuo voto a freddo' })).toBeVisible({ timeout: 10_000 })
  await marco.getByRole('radio', { name: '3 stelle' }).click()
  await marco.getByRole('button', { name: 'Vota' }).click()
  await expect(marco.getByText('Voto salvato.')).toBeVisible()

  await giulia.getByRole('button', { name: /Fase successiva: Voto finale/ }).click()
  await expect(marco.getByRole('heading', { name: 'Il tuo voto finale' })).toBeVisible({ timeout: 10_000 })
  await marco.getByRole('radio', { name: '5 stelle' }).click()
  await marco.getByLabel('Una citazione che ti è rimasta (facoltativa)').fill('Una frase da ricordare')
  await marco.getByRole('button', { name: 'Vota' }).click()
  await expect(marco.getByText('Voto salvato.')).toBeVisible()

  // Riepilogo: medie, cambio di idea, citazione.
  await giulia.getByRole('button', { name: /Fase successiva: Riepilogo/ }).click()
  await expect(marco.getByText('Hanno cambiato idea:')).toBeVisible({ timeout: 10_000 })
  await expect(marco.getByText('Marco (+2)')).toBeVisible()
  await expect(marco.getByText('Una frase da ricordare')).toBeVisible()

  await giulia.getByRole('button', { name: "Chiudi il libro e apri l'estrazione" }).click()
  await expect(giulia.getByText('Il libro è chiuso: vai alla prossima estrazione →')).toBeVisible()

  // Il libro chiuso entra in libreria; il dettaglio mostra i voti e la citazione.
  await marco.getByRole('link', { name: 'Libreria' }).click()
  await marco.getByRole('link', { name: new RegExp(titolo) }).first().click()
  await expect(marco.getByRole('heading', { level: 1, name: titolo })).toBeVisible()
  await expect(marco.getByText('Una frase da ricordare')).toBeVisible()

  // Profilo: tessera con il voto dato e cambio tema, che resta dopo il ricaricamento.
  await marco.getByRole('link', { name: 'Profilo' }).click()
  await expect(marco.getByText('Tessera del club')).toBeVisible()
  await marco.getByText('Notte', { exact: true }).click()
  await expect(marco.locator('html')).toHaveClass(/dark/)
  await marco.reload()
  await expect(marco.locator('html')).toHaveClass(/dark/)
  await marco.getByText('Giorno', { exact: true }).click()
  await expect(marco.locator('html')).not.toHaveClass(/dark/)
})
