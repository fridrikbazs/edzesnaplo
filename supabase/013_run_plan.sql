-- 013: aktív futóiskola tagonként (melyik terv, mikor indult, mely napokon).
-- Csak hozzáad, meglévő adathoz nem nyúl, többször is lefuttatható.
alter table public.members add column if not exists run_plan jsonb;

-- a PostgREST azonnal lássa az új oszlopot
notify pgrst, 'reload schema';
