import { useState } from 'react'

// La dimensione del testo segue quella della copertina: titolo e autore usano unità em.
const sizes = { sm: 'w-14 text-[9px]', md: 'w-24 text-[13px]', lg: 'w-36 text-[16px]' } as const

// Rilegature fisse (non legate al tema) per i libri senza copertina: scelta stabile in base al titolo.
const bindings = ['bg-[#7B2D3B]', 'bg-[#2F4A3F]', 'bg-[#4A3A2E]', 'bg-[#2E3A55]']

function hash(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0
  return Math.abs(h)
}

export function BookCover({
  titolo,
  autore,
  src,
  size = 'md',
}: {
  titolo: string
  autore?: string
  src?: string | null
  size?: keyof typeof sizes
}) {
  const [broken, setBroken] = useState(false)
  const showImage = src && !broken

  return (
    <div
      className={`relative aspect-[2/3] shrink-0 overflow-hidden rounded-r-md rounded-l-sm shadow-book ${sizes[size]} ${showImage ? 'bg-line' : bindings[hash(titolo) % bindings.length]}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={`Copertina di ${titolo}`}
          loading="lazy"
          onError={() => setBroken(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full flex-col justify-between border-y-4 border-double         border-[#C49A3A]/60 px-[0.6em] py-[0.7em] text-[#F7F1E6]">
                  <span className="font-serif text-[0.8em] leading-tight font-semibold break-words hyphens-auto">{titolo}</span>
          {autore && <span className="text-[0.6em] text-[#E0BC62]">{autore}</span>}
        </div>
      )}
      {/* Dorso: una sottile ombra a sinistra dà l'effetto del libro rilegato. */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-r from-black/25 to-transparent" />
    </div>
  )
}
