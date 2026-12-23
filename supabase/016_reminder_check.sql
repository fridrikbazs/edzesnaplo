-- 016: az értesítések időzítőjének javítása + ellenőrzése.
-- Futtasd a Supabase SQL Editorban, egyben. Többször is lefuttatható.
-- A 007-es a korábbi, megszűnt Vercel-címet hívta; ez átállítja a mostanira.
-- Edzéshez, tervhez, beállításhoz nem nyúl. A végén egy kis táblázat mutatja,
-- hogy a futtatás ELŐTT mi volt az időzítő állapota (ebből látszik a hiba oka).

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- 1) Az időzítő állapota, az app Profil → Értesítés füle is ezt olvassa.
--    Csak a csoportkóddal hívható, és a kódot nem adja vissza.
create or replace function public.reminder_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  j record;
  r record;
  h record;
begin
  -- az appból (anon) csak jó csoportkóddal; az SQL Editorból mindig
  if session_user = 'authenticator' and not public.has_group_code() then
    raise exception 'Hibás csoportkód';
  end if;
  select jobid, active into j from cron.job where jobname = 'sportsorkor-reminders' limit 1;
  select status, left(return_message, 300) as message, start_time into r
    from cron.job_run_details where jobid = j.jobid order by start_time desc limit 1;
  -- a pg_net kb. 6 óráig őrzi a válaszokat
  select status_code, left(coalesce(error_msg, content), 300) as message, created into h
    from net._http_response order by created desc limit 1;
  return jsonb_build_object(
    'scheduled', j.jobid is not null,
    'active', coalesce(j.active, false),
    'last_run', r.start_time,
    'last_run_status', r.status,
    'last_run_message', r.message,
    'last_http', h.created,
    'last_http_status', h.status_code,
    'last_http_message', h.message
  );
end $$;
revoke all on function public.reminder_status() from public;
grant execute on function public.reminder_status() to anon, authenticated;

-- 2) A javítás előtti állapot megjegyzése a végső táblázathoz
select set_config('sportsorkor.before', public.reminder_status()::text, false);

-- 3) Az időzítő (újra)létrehozása: ugyanazon a néven felülírja a régit, nem lesz belőle kettő
select cron.schedule(
  'sportsorkor-reminders',
  '*/10 * * * *',
  $$
  select net.http_post(
    url := 'https://sportsorkor.vercel.app/api/reminders',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-group-code', (select group_code from private.app_settings where id = 1)
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
select cron.alter_job(jobid, active := true) from cron.job where jobname = 'sportsorkor-reminders';

notify pgrst, 'reload schema';

-- 4) Eredmény
with b as (select current_setting('sportsorkor.before')::jsonb as s)
select x.mit as "Mit néztünk", x.ertek as "A javítás előtt"
from b, lateral (values
  (1, 'Be volt állítva az időzítő?', case when (s->>'scheduled')::boolean then 'igen' else 'NEM' end),
  (2, 'Aktív volt?', case when (s->>'active')::boolean then 'igen' else 'NEM' end),
  (3, 'Utolsó futás', coalesce(to_char((s->>'last_run')::timestamptz at time zone 'Europe/Budapest', 'YYYY-MM-DD HH24:MI'), 'még nem futott')),
  (4, 'Utolsó futás eredménye', coalesce(nullif(concat_ws(': ', s->>'last_run_status', s->>'last_run_message'), ''), '–')),
  (5, 'Az app utolsó válasza', coalesce(to_char((s->>'last_http')::timestamptz at time zone 'Europe/Budapest', 'YYYY-MM-DD HH24:MI'), 'nem volt')),
  (6, 'A válasz tartalma', coalesce(nullif(concat_ws(': ', s->>'last_http_status', s->>'last_http_message'), ''), '–'))
) as x(n, mit, ertek)
order by x.n;
