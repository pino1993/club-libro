import { expect, test } from '@playwright/test'
import { entra } from './login'

test('un membro entra con il codice e propone un libro a mano', async ({ page }) => {
  await entra(page, 'marco@club.test')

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
