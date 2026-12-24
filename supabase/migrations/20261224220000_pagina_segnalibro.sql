-- Segnalibro a pagine. `percentuale` resta per barre e promemoria; `pagina` è vuota nei dati precedenti.
alter table public.reading_progress add column pagina int check (pagina >= 0);
