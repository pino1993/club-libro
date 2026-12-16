import { Feather } from 'lucide-react'

export function Prossimamente({ titolo }: { titolo: string }) {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <Feather size={40} strokeWidth={1.3} className="text-gold" aria-hidden />
      <h1 className="text-3xl font-semibold">{titolo}</h1>
      <p className="font-serif text-ink-muted italic">Questo capitolo è ancora in fase di scrittura.</p>
    </div>
  )
}
