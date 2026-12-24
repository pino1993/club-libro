// Per difetto: il 100% compare solo all'ultima pagina.
export function percentualeDaPagina(pagina: number, totale: number): number {
  return Math.floor((pagina * 100) / totale)
}

/** La pagina salvata vale solo se concorda con la percentuale: dati vecchi e app non aggiornate scrivono solo quest'ultima. */
export function paginaCorrente(riga: { pagina: number | null; percentuale: number } | undefined, totale: number): number {
  if (!riga) return 0
  const { pagina, percentuale } = riga
  if (pagina !== null && pagina <= totale && percentualeDaPagina(pagina, totale) === percentuale) return pagina
  return Math.ceil((totale * percentuale) / 100)
}
