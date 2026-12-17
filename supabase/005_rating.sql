-- 005: gyakorlatonkénti nehézség-értékelés (könnyű / megfelelő / nehéz) az ajánláshoz
-- Futtasd le egyszer a Supabase SQL Editorban (a 004 után). Többször is futtatható.

alter table public.session_exercises
  add column if not exists rating text check (rating in ('easy', 'ok', 'hard'));

notify pgrst, 'reload schema';
