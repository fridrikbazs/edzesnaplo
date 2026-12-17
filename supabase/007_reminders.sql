-- 007: edzés kezdési időpont a heti tervben + automatikus emlékeztetők
-- Futtasd a Supabase SQL Editorban (egyben, egyszer). Újrafuttatható.

-- 1) Kezdési időpont a heti terv napjaihoz (nem kötelező)
alter table public.plan_days add column if not exists start_time time;

-- 2) Napló, hogy egy emlékeztető ne menjen ki kétszer
create table if not exists public.reminder_log (
  key text primary key,
  sent_at timestamptz not null default now()
);
alter table public.reminder_log enable row level security;
drop policy if exists group_access on public.reminder_log;
create policy group_access on public.reminder_log for all to anon, authenticated
  using (public.has_group_code()) with check (public.has_group_code());
grant select, insert, update, delete on public.reminder_log to anon, authenticated;

-- 3) Időzítés: 10 percenként meghívjuk az app /api/reminders függvényét.
--    A csoportkódot a beállításokból olvassa, így kódváltás után sem kell hozzányúlni.
--    Ha más címen fut az app, az URL-t itt írd át.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'sportsorkor-reminders',
  '*/10 * * * *',
  $$
  select net.http_post(
    url := 'https://edzesnaplo-alpha.vercel.app/api/reminders',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-group-code', (select group_code from private.app_settings where id = 1)
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);

notify pgrst, 'reload schema';
