import { useState } from 'react'

export type Tema = 'auto' | 'chiaro' | 'scuro'

const CHIAVE = 'tema'
const scuroDiSistema = () => matchMedia('(prefers-color-scheme: dark)')

function leggiTema(): Tema {
  const t = localStorage.getItem(CHIAVE)
  return t === 'chiaro' || t === 'scuro' ? t : 'auto'
}

function applica(tema: Tema) {
  const scuro = tema === 'scuro' || (tema === 'auto' && scuroDiSistema().matches)
  document.documentElement.classList.toggle('dark', scuro)
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', scuro ? '#1A1512' : '#F7F1E6')
}

/** Tema scelto sul dispositivo. */
export function useTema() {
  const [tema, setTema] = useState<Tema>(leggiTema)

  function scegli(nuovo: Tema) {
    if (nuovo === 'auto') localStorage.removeItem(CHIAVE)
    else localStorage.setItem(CHIAVE, nuovo)
    applica(nuovo)
    setTema(nuovo)
  }

  return [tema, scegli] as const
}

/** In "auto" l'app segue il telefono anche se cambia tema mentre è aperta. Il primo disegno lo fa lo script in index.html. */
export function seguiTemaDiSistema() {
  scuroDiSistema().addEventListener('change', () => applica(leggiTema()))
}
