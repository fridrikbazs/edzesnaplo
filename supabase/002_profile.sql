-- 002: profil adatok az izomtérképhez + egységes grafikon színek
-- Futtasd le egyszer a Supabase SQL Editorban.

alter table public.members
  add column if not exists sex text check (sex in ('male', 'female')),
  add column if not exists birth_year int check (birth_year between 1920 and 2020),
  add column if not exists height_cm numeric(5,1) check (height_cm between 100 and 250),
  add column if not exists body_weight_kg numeric(5,1) check (body_weight_kg between 30 and 300);

-- Grafikonbarát színek (sötét háttéren is jól elkülönülnek), névsor szerint
with ordered as (
  select id, row_number() over (order by name) as rn from public.members
)
update public.members m
set color = (array['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'])[((o.rn - 1) % 8) + 1]
from ordered o
where o.id = m.id;
