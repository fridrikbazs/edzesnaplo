-- 006: meghívás közös edzésre + push értesítések feliratkozásai
-- Futtasd le egyszer a Supabase SQL Editorban (a 005 után). Többször is futtatható.

create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  from_member uuid not null references public.members(id) on delete cascade,
  to_member uuid not null references public.members(id) on delete cascade,
  template_id uuid references public.templates(id) on delete set null,
  title text not null default 'Edzés',
  starts_at timestamptz not null,
  -- pending: válaszra vár · accepted · declined · proposed: a meghívott másik időpontot javasolt
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'proposed')),
  proposed_at timestamptz,
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists invites_to_idx on public.invites (to_member, starts_at);
create index if not exists invites_from_idx on public.invites (from_member, starts_at);

-- Web Push feliratkozások (telefononként egy)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index if not exists push_subscriptions_member_idx on public.push_subscriptions (member_id);

do $$
declare t text;
begin
  foreach t in array array['invites','push_subscriptions']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists group_access on public.%I', t);
    execute format('create policy group_access on public.%I for all to anon, authenticated using (public.has_group_code()) with check (public.has_group_code())', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
