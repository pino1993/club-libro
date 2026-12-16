-- Aggiornamenti in tempo reale (rispettano RLS). `reviews` resta fuori: ognuno legge solo i propri voti,
-- i conteggi arrivano da meeting_stats().
alter publication supabase_realtime add table
  public.books, public.draws, public.meetings, public.meeting_attendance, public.reading_progress, public.club_settings;
