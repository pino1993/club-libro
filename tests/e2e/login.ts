import { expect, type Page } from '@playwright/test'

// Richiede `supabase start` con il seed. I codici OTP arrivano su Mailpit.
const MAILPIT = 'http://127.0.0.1:54324/api/v1'

async function codiceOtp(page: Page, email: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const res = await page.request.get(`${MAILPIT}/search?query=to:${encodeURIComponent(email)}`)
    const { messages } = await res.json()
    if (messages?.length) {
      const msg = await (await page.request.get(`${MAILPIT}/message/${messages[0].ID}`)).json()
      const codice = /\b\d{6}\b/.exec(msg.Text)?.[0]
      if (codice) return codice
    }
    await page.waitForTimeout(500)
  }
  throw new Error(`Codice OTP per ${email} non arrivato su Mailpit`)
}

export async function entra(page: Page, email: string) {
  await page.request.delete(`${MAILPIT}/search?query=to:${encodeURIComponent(email)}`)
  page.on('dialog', (d) => d.accept())
  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByLabel('La tua email').fill(email)
  await page.getByRole('button', { name: 'Ricevi un codice via email' }).click()
  await page.getByLabel('Codice').fill(await codiceOtp(page, email))
  await page.getByRole('button', { name: 'Entra nel club' }).click()
  await expect(page.getByRole('navigation', { name: 'Navigazione principale' })).toBeVisible()
}
