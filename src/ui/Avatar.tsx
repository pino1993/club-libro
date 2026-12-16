export function Avatar({ nome, url, size = 40 }: { nome: string; url?: string | null; size?: number }) {
  const iniziali = nome
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')

  return url ? (
    <img src={url} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" referrerPolicy="no-referrer" />
  ) : (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className="grid shrink-0 place-items-center rounded-full bg-library font-serif text-sm font-semibold text-surface"
    >
      {iniziali}
    </span>
  )
}
