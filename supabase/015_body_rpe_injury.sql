-- 015: testnapló (testsúly, körméretek), RPE sorozatonként, fájdalom / sérülés jelölése.
-- Csak hozzáad (új tábla, új oszlopok), meglévő adathoz nem nyúl, többször is lefuttatható.

-- 1) Testnapló: dátumonként testsúly és körméretek (mind opcionális)
create table if not exists public.body_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  logged_on date not null default current_date,
  weight_kg numeric(5,1) check (weight_kg is null or weight_kg between 20 and 400),
  waist_cm numeric(5,1) check (waist_cm is null or waist_cm between 30 and 250),
  chest_cm numeric(5,1) check (chest_cm is null or chest_cm between 30 and 250),
  hip_cm numeric(5,1) check (hip_cm is null or hip_cm between 30 and 250),
  arm_cm numeric(5,1) check (arm_cm is null or arm_cm between 10 and 100),
  thigh_cm numeric(5,1) check (thigh_cm is null or thigh_cm between 20 and 150),
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now(),
  unique (member_id, logged_on)
);
create index if not exists body_logs_member_idx on public.body_logs (member_id, logged_on desc);
alter table public.body_logs enable row level security;
drop policy if exists group_access on public.body_logs;
create policy group_access on public.body_logs for all to anon, authenticated
  using (public.has_group_code()) with check (public.has_group_code());
grant select, insert, update, delete on public.body_logs to anon, authenticated;

-- 2) RPE (érzett nehézség, 6–10) sorozatonként, opcionális
alter table public.sets add column if not exists rpe numeric(3,1) check (rpe is null or rpe between 1 and 10);

-- 3) Fájdalom / sérülés tagonként: [{ "area": "váll", "level": "enyhe" | "erős", "note": "...", "since": "2026-12-21" }]
alter table public.members add column if not exists injuries jsonb not null default '[]'::jsonb;

notify pgrst, 'reload schema';
