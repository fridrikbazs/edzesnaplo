-- 012: szuperszett / kör csoportosítás az edzésekben és a sablonokban.
-- Csak hozzáad (egy-egy opcionális oszlop), meglévő adathoz nem nyúl, többször is lefuttatható.
alter table public.session_exercises add column if not exists superset_group smallint;
alter table public.template_exercises add column if not exists superset_group smallint;

-- a PostgREST azonnal lássa az új oszlopokat
notify pgrst, 'reload schema';
