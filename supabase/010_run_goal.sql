-- 010: heti futó km cél tagonként. Csak hozzáad, meglévő adathoz nem nyúl, többször is lefuttatható.
alter table public.members add column if not exists weekly_km_goal numeric;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'members_weekly_km_goal_check') then
    alter table public.members add constraint members_weekly_km_goal_check
      check (weekly_km_goal is null or (weekly_km_goal > 0 and weekly_km_goal <= 500));
  end if;
end $$;

-- a PostgREST azonnal lássa az új oszlopot
notify pgrst, 'reload schema';
