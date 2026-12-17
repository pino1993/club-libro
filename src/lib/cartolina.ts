// Cartolina 1080×1350 (formato verticale di WhatsApp/Instagram) con una citazione del club.

export type DatiCartolina = { citazione: string; nome: string; titolo: string; autore: string }

const L = 1080
const H = 1350
const colori = { fondo: '#7B2D3B', carta: '#F7F1E6', oro: '#C49A3A', oroChiaro: '#E0BC62' }
const serif = '"Fraunces Variable", Georgia, serif'
const sans = '"Inter Variable", system-ui, sans-serif'

/** Spezza il testo in righe larghe al massimo `max`; rispetta gli a capo scritti dall'utente. */
export function aCapo(testo: string, max: number, misura: (s: string) => number): string[] {
  const righe: string[] = []
  for (const paragrafo of testo.split(/\r?\n/)) {
    let riga = ''
    for (const parola of paragrafo.split(/\s+/).filter(Boolean)) {
      const prova = riga ? `${riga} ${parola}` : parola
      if (riga && misura(prova) > max) {
        righe.push(riga)
        riga = parola
      } else {
        riga = prova
      }
    }
    if (riga) righe.push(riga)
  }
  return righe
}

/** Taglia l'ultima riga con "…" se le righe sono più di `max`. */
export function limitaRighe(righe: string[], max: number): string[] {
  if (righe.length <= max) return righe
  const ultima = righe[max - 1].replace(/[\s,.;:!?…]*\S*$/, '')
  return [...righe.slice(0, max - 1), `${ultima}…`]
}

function accorcia(ctx: CanvasRenderingContext2D, testo: string, max: number): string {
  if (ctx.measureText(testo).width <= max) return testo
  let t = testo
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1)
  return `${t.trimEnd()}…`
}

async function caricaLogo(): Promise<HTMLImageElement | null> {
  const img = new Image()
  img.src = '/favicon.svg'
  try {
    await img.decode()
    return img
  } catch {
    return null
  }
}

export async function disegnaCartolina(d: DatiCartolina): Promise<Blob> {
  await Promise.all([document.fonts.load(`italic 60px ${serif}`), document.fonts.load(`600 40px ${serif}`), document.fonts.load(`600 30px ${sans}`)])
  const logo = await caricaLogo()

  const canvas = document.createElement('canvas')
  canvas.width = L
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = colori.fondo
  ctx.fillRect(0, 0, L, H)
  ctx.strokeStyle = colori.oro
  ctx.globalAlpha = 0.6
  ctx.lineWidth = 3
  ctx.strokeRect(40, 40, L - 80, H - 80)
  ctx.globalAlpha = 1

  if (logo) ctx.drawImage(logo, L / 2 - 44, 96, 88, 88)
  ctx.fillStyle = colori.oroChiaro
  ctx.font = `600 28px ${sans}`
  ctx.fillText('C L U B   D E L   L I B R O', L / 2, 236)

  ctx.fillStyle = colori.oro
  ctx.font = `200px ${serif}`
  ctx.fillText('“', L / 2, 450)

  // Corpo più grande possibile che stia nell'area della citazione.
  const area = { alto: 470, basso: 1030, larghezza: 860 }
  let corpo = 72
  let righe: string[] = []
  for (; corpo >= 36; corpo -= 4) {
    ctx.font = `italic 400 ${corpo}px ${serif}`
    righe = aCapo(d.citazione, area.larghezza, (s) => ctx.measureText(s).width)
    if (righe.length * corpo * 1.35 <= area.basso - area.alto) break
  }
  corpo = Math.max(corpo, 36)
  const interlinea = corpo * 1.35
  righe = limitaRighe(righe, Math.floor((area.basso - area.alto) / interlinea))
  const inizio = area.alto + (area.basso - area.alto - righe.length * interlinea) / 2 + corpo
  ctx.fillStyle = colori.carta
  righe.forEach((r, i) => ctx.fillText(r, L / 2, inizio + i * interlinea))

  ctx.fillStyle = colori.oro
  ctx.fillRect(L / 2 - 60, 1080, 120, 3)

  ctx.fillStyle = colori.carta
  ctx.font = `600 42px ${serif}`
  ctx.fillText(accorcia(ctx, `«${d.titolo}»`, area.larghezza), L / 2, 1160)
  ctx.globalAlpha = 0.8
  ctx.font = `400 30px ${sans}`
  ctx.fillText(accorcia(ctx, `${d.autore} · scelta da ${d.nome}`, area.larghezza), L / 2, 1215)
  ctx.globalAlpha = 1

  return new Promise((ok, ko) => canvas.toBlob((b) => (b ? ok(b) : ko(new Error('Immagine non generata'))), 'image/png'))
}

export async function condividiCartolina(d: DatiCartolina): Promise<'condivisa' | 'scaricata' | 'annullata'> {
  const blob = await disegnaCartolina(d)
  const file = new File([blob], 'citazione-club-del-libro.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'condivisa'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'annullata'
      throw e
    }
  }
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'scaricata'
}
