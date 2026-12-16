export type Categoria = 'breve' | 'libero'

export const SOGLIA_BREVE = 250

/** Un libro è "breve" solo se ha un numero di pagine noto e non superiore alla soglia (coerente con il check nel DB). */
export function categoriePossibili(pagine: number | null | undefined): Categoria[] {
  if (pagine != null && pagine > 0 && pagine <= SOGLIA_BREVE) return ['breve', 'libero']
  return ['libero']
}
