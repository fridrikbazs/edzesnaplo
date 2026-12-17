-- 004: lájkok és kommentek az edzésekre + heti edzésterv
-- Futtasd le egyszer a Supabase SQL Editorban (a 003 után). Többször is futtatható.

-- Lájk (kudos): egy tag egy edzést egyszer lájkolhat
create table if not exists public.session_likes (
  session_id uuid not null references public.sessions(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (session_id, member_id)
);

-- Rövid komment egy edzéshez
create table if not exists public.session_comments (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

-- Heti edzésterv: melyik napon melyik sablon
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  name text not null default 'Heti terv',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.plan_days (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans(id) on delete cascade,
  template_id uuid not null references public.templates(id) on delete cascade,
  weekday smallint check (weekday between 1 and 7),  -- 1 = hétfő … 7 = vasárnap
  position int not null default 0
);

create index if not exists session_likes_session_idx on public.session_likes (session_id);
create index if not exists session_comments_session_idx on public.session_comments (session_id, created_at);
create index if not exists plans_member_idx on public.plans (member_id);
create index if not exists plan_days_plan_idx on public.plan_days (plan_id);

do $$
declare t text;
begin
  foreach t in array array['session_likes','session_comments','plans','plan_days']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists group_access on public.%I', t);
    execute format('create policy group_access on public.%I for all to anon, authenticated using (public.has_group_code()) with check (public.has_group_code())', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
