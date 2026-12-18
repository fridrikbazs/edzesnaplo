-- 009: sörszámláló + értesítési beállítások
-- Futtasd le egyszer a Supabase SQL Editorban (a 008 után). Többször is futtatható.
-- Csak új táblát és új oszlopot ad hozzá: a meglévő edzések, sablonok, tervek,
-- profiladatok és értesítési feliratkozások nem változnak.

-- 1) Értesítési beállítások tagonként. Üres = minden értesítés bekapcsolva (mint eddig).
--    Kulcsok: invite, reminder, social, activity, beer, weekly; false = kikapcsolva.
alter table public.members add column if not exists notify_prefs jsonb not null default '{}'::jsonb;

-- 2) Sörszámláló: aki egy héten kevesebbet edz, mint amit a heti terve ír, egy kört fizet.
--    A hét lezárása után (hétfőn reggel) az app magától írja be; bárki jelölheti kifizetettnek
--    vagy felmentheti (pl. betegség).
create table if not exists public.beer_debts (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  week_start date not null,                 -- a hét hétfője
  planned int not null default 0,
  done int not null default 0,
  rounds int not null default 1 check (rounds between 1 and 7),
  reason text check (char_length(reason) <= 200),
  status text not null default 'open' check (status in ('open', 'paid', 'excused')),
  settled_by uuid references public.members(id) on delete set null,
  settled_at timestamptz,
  created_at timestamptz not null default now(),
  unique (member_id, week_start)
);

create index if not exists beer_debts_member_idx on public.beer_debts (member_id, week_start desc);

alter table public.beer_debts enable row level security;
drop policy if exists group_access on public.beer_debts;
create policy group_access on public.beer_debts for all to anon, authenticated
  using (public.has_group_code()) with check (public.has_group_code());
grant select, insert, update, delete on public.beer_debts to anon, authenticated;

notify pgrst, 'reload schema';
