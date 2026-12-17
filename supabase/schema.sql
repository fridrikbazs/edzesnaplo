-- Edzésnapló – adatbázisséma (Supabase / PostgreSQL)
-- Futtasd le egyben a Supabase SQL Editorban. Előtte írd át lent a csoportkódot!

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------
-- Csoportkód: e-mailes bejelentkezés helyett ez véd.
-- A kliens minden kérésben elküldi az "x-group-code" fejlécben.
-- ---------------------------------------------------------------
create schema if not exists private;

create table if not exists private.app_settings (
  id int primary key default 1 check (id = 1),
  group_code text not null
);

insert into private.app_settings (id, group_code)
values (1, 'IRD-AT-EZT-A-KODOT')          -- <<< ide a saját közös kódotok
on conflict (id) do update set group_code = excluded.group_code;

create or replace function public.has_group_code()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    (current_setting('request.headers', true)::json ->> 'x-group-code')
      = (select group_code from private.app_settings where id = 1),
    false);
$$;

create or replace function public.check_group_code(code text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.app_settings where id = 1 and group_code = code);
$$;

grant execute on function public.has_group_code() to anon, authenticated;
grant execute on function public.check_group_code(text) to anon, authenticated;

-- ---------------------------------------------------------------
-- Táblák
-- ---------------------------------------------------------------
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  color text not null default '#338ced',
  sex text check (sex in ('male', 'female')),
  birth_year int check (birth_year between 1920 and 2020),
  height_cm numeric(5,1) check (height_cm between 100 and 250),
  body_weight_kg numeric(5,1) check (body_weight_kg between 30 and 300),
  created_at timestamptz not null default now()
);

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category text not null check (category in ('strength', 'cardio')),
  equipment text not null default 'egyéb',
  muscle text not null default 'egyéb',
  tracking_type text not null default 'weight_reps'
    check (tracking_type in ('weight_reps', 'reps', 'distance_time', 'time')),
  created_by uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  name text not null,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.template_exercises (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.templates(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  position int not null default 0,
  target_sets int not null default 3,
  target_reps int,
  target_weight_kg numeric(6,2)
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  template_id uuid references public.templates(id) on delete set null,
  name text not null default 'Edzés',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  notes text
);

create table if not exists public.session_exercises (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  position int not null default 0,
  notes text
);

create table if not exists public.sets (
  id uuid primary key default gen_random_uuid(),
  session_exercise_id uuid not null references public.session_exercises(id) on delete cascade,
  set_number int not null,
  reps int,
  weight_kg numeric(6,2),
  distance_m numeric(9,1),
  duration_s int,
  is_warmup boolean not null default false,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists sessions_member_idx on public.sessions (member_id, started_at desc);
create index if not exists session_exercises_session_idx on public.session_exercises (session_id);
create index if not exists session_exercises_exercise_idx on public.session_exercises (exercise_id);
create index if not exists sets_se_idx on public.sets (session_exercise_id);
create index if not exists template_exercises_tpl_idx on public.template_exercises (template_id);

-- ---------------------------------------------------------------
-- Jogosultság: csak helyes csoportkóddal lehet olvasni és írni
-- ---------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['members','exercises','templates','template_exercises','sessions','session_exercises','sets']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists group_access on public.%I', t);
    execute format('create policy group_access on public.%I for all to anon, authenticated using (public.has_group_code()) with check (public.has_group_code())', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------
-- Alap gyakorlatok
-- ---------------------------------------------------------------
insert into public.exercises (name, category, equipment, muscle, tracking_type) values
  ('Guggolás (rúd)',                 'strength', 'rúd',            'láb',     'weight_reps'),
  ('Front guggolás',                 'strength', 'rúd',            'láb',     'weight_reps'),
  ('Lábtolás gépen',                 'strength', 'gép',            'láb',     'weight_reps'),
  ('Lábnyújtás gépen',               'strength', 'gép',            'láb',     'weight_reps'),
  ('Lábhajlítás gépen',              'strength', 'gép',            'láb',     'weight_reps'),
  ('Kitörés kézisúlyzóval',          'strength', 'kézisúlyzó',     'láb',     'weight_reps'),
  ('Bolgár guggolás',                'strength', 'kézisúlyzó',     'láb',     'weight_reps'),
  ('Román felhúzás',                 'strength', 'rúd',            'láb',     'weight_reps'),
  ('Csípőemelés (hip thrust)',       'strength', 'rúd',            'láb',     'weight_reps'),
  ('Vádliemelés gépen',              'strength', 'gép',            'láb',     'weight_reps'),
  ('Felhúzás',                       'strength', 'rúd',            'hát',     'weight_reps'),
  ('Húzódzkodás',                    'strength', 'saját testsúly', 'hát',     'reps'),
  ('Lehúzás csigán',                 'strength', 'kábel',          'hát',     'weight_reps'),
  ('Döntött törzsű evezés rúddal',   'strength', 'rúd',            'hát',     'weight_reps'),
  ('Egykezes evezés kézisúlyzóval',  'strength', 'kézisúlyzó',     'hát',     'weight_reps'),
  ('Ülő evezés csigán',              'strength', 'kábel',          'hát',     'weight_reps'),
  ('Evezés gépen',                   'strength', 'gép',            'hát',     'weight_reps'),
  ('Fekvenyomás',                    'strength', 'rúd',            'mell',    'weight_reps'),
  ('Ferde fekvenyomás',              'strength', 'rúd',            'mell',    'weight_reps'),
  ('Fekvenyomás kézisúlyzóval',      'strength', 'kézisúlyzó',     'mell',    'weight_reps'),
  ('Ferde nyomás kézisúlyzóval',     'strength', 'kézisúlyzó',     'mell',    'weight_reps'),
  ('Mellgép (chest press)',          'strength', 'gép',            'mell',    'weight_reps'),
  ('Tárogatás gépen (pec deck)',     'strength', 'gép',            'mell',    'weight_reps'),
  ('Kábeles tárogatás',              'strength', 'kábel',          'mell',    'weight_reps'),
  ('Tolódzkodás',                    'strength', 'saját testsúly', 'mell',    'reps'),
  ('Fekvőtámasz',                    'strength', 'saját testsúly', 'mell',    'reps'),
  ('Vállból nyomás rúddal',          'strength', 'rúd',            'váll',    'weight_reps'),
  ('Vállból nyomás kézisúlyzóval',   'strength', 'kézisúlyzó',     'váll',    'weight_reps'),
  ('Vállnyomó gép',                  'strength', 'gép',            'váll',    'weight_reps'),
  ('Oldalemelés',                    'strength', 'kézisúlyzó',     'váll',    'weight_reps'),
  ('Face pull',                      'strength', 'kábel',          'váll',    'weight_reps'),
  ('Bicepsz hajlítás rúddal',        'strength', 'rúd',            'kar',     'weight_reps'),
  ('Bicepsz hajlítás kézisúlyzóval', 'strength', 'kézisúlyzó',     'kar',     'weight_reps'),
  ('Kalapács bicepsz',               'strength', 'kézisúlyzó',     'kar',     'weight_reps'),
  ('Tricepsz letolás csigán',        'strength', 'kábel',          'kar',     'weight_reps'),
  ('Francia nyomás',                 'strength', 'rúd',            'kar',     'weight_reps'),
  ('Hasprés gépen',                  'strength', 'gép',            'has',     'weight_reps'),
  ('Lábemelés függésben',            'strength', 'saját testsúly', 'has',     'reps'),
  ('Plank',                          'strength', 'saját testsúly', 'has',     'time'),
  ('Futás',                          'cardio',   'egyéb',          'kardió',  'distance_time'),
  ('Futópad',                        'cardio',   'gép',            'kardió',  'distance_time'),
  ('Szobabicikli',                   'cardio',   'gép',            'kardió',  'distance_time'),
  ('Evezőpad (ergométer)',           'cardio',   'gép',            'kardió',  'distance_time'),
  ('Elliptikus tréner',              'cardio',   'gép',            'kardió',  'time')
on conflict (name) do nothing;

-- ---------------------------------------------------------------
-- A 4 tag – írd át a neveket!
-- ---------------------------------------------------------------
insert into public.members (name, color) values
  ('Tag 1', '#338ced'),
  ('Tag 2', '#e76624'),
  ('Tag 3', '#00a888'),
  ('Tag 4', '#d28e05')
on conflict (name) do nothing;
