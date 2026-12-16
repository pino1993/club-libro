import { useMemo } from 'react'

const colori = ['#7B2D3B', '#C49A3A', '#2F4A3F', '#E0BC62', '#F7F1E6']

// Pseudo-casuale deterministico: render stabili e posizioni comunque sparse.
const caso = (i: number, seme: number) => {
  const x = Math.sin(i * 12.9898 + seme * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/** Pioggia di coriandoli in CSS puro (nascosta a chi preferisce meno animazioni). */
export function Confetti({ quanti = 60 }: { quanti?: number }) {
  const pezzi = useMemo(
    () =>
      Array.from({ length: quanti }, (_, i) => ({
        left: caso(i, 1) * 100,
        delay: caso(i, 2) * 0.8,
        durata: 2.2 + caso(i, 3) * 1.6,
        colore: colori[i % colori.length],
        giro: caso(i, 4) * 720 - 360,
      })),
    [quanti],
  )

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden motion-reduce:hidden">
      {pezzi.map((p, i) => (
        <span
          key={i}
          className="confetto absolute -top-4 block h-3 w-2 rounded-[2px]"
          style={{
            left: `${p.left}%`,
            background: p.colore,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.durata}s`,
            ['--giro' as string]: `${p.giro}deg`,
          }}
        />
      ))}
    </div>
  )
}
