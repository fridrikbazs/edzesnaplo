-- 011: új tag (Jeri) + értesítési eszközök állapota.
-- Csak hozzáad, meglévő adathoz és beállításhoz nem nyúl, többször is lefuttatható.

-- 1) Jeri, mint ötödik tag (ha már van ilyen nevű, nem történik semmi)
insert into public.members (name, color) values ('Jeri', '#ec4899')
on conflict (name) do nothing;

-- 2) Értesítési eszközönként: mikor ment ki utoljára sikeresen, és mi volt az utolsó hiba
alter table public.push_subscriptions add column if not exists last_ok_at timestamptz;
alter table public.push_subscriptions add column if not exists last_error text;
alter table public.push_subscriptions add column if not exists last_error_at timestamptz;

-- a PostgREST azonnal lássa az új oszlopokat
notify pgrst, 'reload schema';
