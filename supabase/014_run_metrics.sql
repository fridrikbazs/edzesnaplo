-- 014: futásadatok az edzéshez: pulzus (átlag/max), lépésszám, szintemelkedés,
-- valamint honnan jött (kézi, fájl, Strava) és a külső azonosító, hogy egy futás ne kerüljön be kétszer.
-- Csak hozzáad, meglévő adathoz nem nyúl, többször is lefuttatható.
alter table public.sessions add column if not exists avg_hr smallint;
alter table public.sessions add column if not exists max_hr smallint;
alter table public.sessions add column if not exists steps integer;
alter table public.sessions add column if not exists elevation_m integer;
alter table public.sessions add column if not exists source text;
alter table public.sessions add column if not exists external_id text;
create unique index if not exists sessions_external_id_key on public.sessions (external_id) where external_id is not null;

-- a PostgREST azonnal lássa az új oszlopokat
notify pgrst, 'reload schema';
