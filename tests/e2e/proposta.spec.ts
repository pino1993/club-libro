import { expect, test, type Page } from '@playwright/test'

// Richiede `supabase start` con il seed: Marco è un membro attivo. I codici OTP arrivano su Mailpit.
const MAILPIT = 'http://127.0.0.1:54324/api/v1'
const EMAIL = 'marco@club.test'

async function codiceOtp(page: Page): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const res = await page.request.get(`${MAILPIT}/search?query=to:${encodeURIComponent(EMAIL)}`)
    const { messages } = await res.json()
    if (messages?.length) {
      const msg = await (await page.request.get(`${MAILPIT}/message/${messages[0].ID}`)).json()
      const codice = /\b\d{6}\b/.exec(msg.Text)?.[0]
      if (codice) return codice
    }
    await page.waitForTimeout(500)
  }
  throw new Error('Codice OTP non arrivato su Mailpit')
}

test('un membro entra con il codice e propone un libro a mano', async ({ page }) => {
  await page.request.delete(`${MAILPIT}/messages`)
  page.on('dialog', (d) => d.accept())

  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByLabel('La tua email').fill(EMAIL)
  await page.getByRole('button', { name: 'Ricevi un codice via email' }).click()
  await page.getByLabel('Codice').fill(await codiceOtp(page))
  await page.getByRole('button', { name: 'Entra nel club' }).click()

  await page.getByRole('link', { name: 'Proposte' }).click()
  const breve = page.getByRole('region', { name: 'Il tuo scaffale' }).locator('> div').first()
  const proponi = breve.getByRole('button', { name: 'Proponi' })
  const ritira = breve.getByRole('button', { name: 'Ritira' })

  // Libera lo scaffale del mese breve se il seed (o un run precedente) l'ha già occupato.
  await expect(proponi.or(ritira)).toBeEnabled()
  if (await ritira.isVisible()) await ritira.click()
  await expect(proponi).toBeEnabled()
  await proponi.click()

  const titolo = `Libro e2e ${Date.now()}`
  await page.getByRole('button', { name: 'Inserisci a mano' }).click()
  await page.getByLabel('Titolo', { exact: true }).fill(titolo)
  await page.getByLabel('Autore').fill('Autore di prova')
  await page.getByLabel('Pagine').fill('120')
  await page.getByRole('button', { name: 'Proponi', exact: true }).last().click()

  await expect(breve.getByText(titolo).first()).toBeVisible()

  // Pulizia: ritira la proposta di prova.
  await ritira.click()
  await expect(proponi).toBeVisible()
})
