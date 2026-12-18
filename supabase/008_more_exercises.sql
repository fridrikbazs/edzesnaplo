-- 008: még több gyakorlat (segített húzódzkodás, függés, alkar/fogás, saját testsúlyos, törzs, mobilitás)
-- Futtasd le egyszer a Supabase SQL Editorban (a 007 után). Többször is futtatható.
-- Csak új gyakorlatokat ad hozzá: a meglévő gyakorlatok, edzések, sablonok, tervek,
-- profiladatok és értesítési beállítások nem változnak.

insert into public.exercises (name, name_en, category, equipment, muscle, tracking_type) values
  -- FÜGGÉS, FOGÁS, ALKAR
  ('Holt függés (dead hang)',              'Dead Hang',                     'strength', 'saját testsúly', 'kar',    'time'),
  ('Aktív függés (lapocka behúzva)',       'Active Hang',                   'strength', 'saját testsúly', 'hát',    'time'),
  ('Egykezes függés',                      'One-arm Dead Hang',             'strength', 'saját testsúly', 'kar',    'time'),
  ('Törölközős függés',                    'Towel Hang',                    'strength', 'saját testsúly', 'kar',    'time'),
  ('Csuklóhajlítás kézisúlyzóval',         'Dumbbell Wrist Curl',           'strength', 'kézisúlyzó',     'kar',    'weight_reps'),
  ('Fordított csuklóhajlítás',             'Reverse Wrist Curl',            'strength', 'rúd',            'kar',    'weight_reps'),
  ('Csuklóhajlítás háta mögött',           'Behind-the-back Wrist Curl',    'strength', 'rúd',            'kar',    'weight_reps'),
  ('Csuklóhenger (wrist roller)',          'Wrist Roller',                  'strength', 'egyéb',          'kar',    'weight_reps'),
  ('Alkarforgatás kézisúlyzóval',          'Dumbbell Pronation/Supination', 'strength', 'kézisúlyzó',     'kar',    'weight_reps'),
  ('Zottman bicepsz',                      'Zottman Curl',                  'strength', 'kézisúlyzó',     'kar',    'weight_reps'),
  ('Tárcsacsípés (plate pinch)',           'Plate Pinch Hold',              'strength', 'egyéb',          'kar',    'time'),
  ('Kézierősítő szorítás',                 'Hand Gripper',                  'strength', 'egyéb',          'kar',    'reps'),
  ('Bőröndhordás (egykezes)',              'Suitcase Carry',                'strength', 'kézisúlyzó',     'has',    'weight_reps'),
  ('Fej feletti hordás',                   'Overhead Carry',                'strength', 'kettlebell',     'váll',   'weight_reps'),
  -- FELSŐTEST SAJÁT TESTSÚLLYAL / SZALAGGAL
  ('Térdelő fekvőtámasz',                  'Knee Push-up',                  'strength', 'saját testsúly', 'mell',   'reps'),
  ('Ferde fekvőtámasz (kéz magasan)',      'Incline Push-up',               'strength', 'saját testsúly', 'mell',   'reps'),
  ('Lábemelt fekvőtámasz',                 'Decline Push-up',               'strength', 'saját testsúly', 'mell',   'reps'),
  ('Gyémánt fekvőtámasz',                  'Diamond Push-up',               'strength', 'saját testsúly', 'kar',    'reps'),
  ('Pike fekvőtámasz',                     'Pike Push-up',                  'strength', 'saját testsúly', 'váll',   'reps'),
  ('Segített húzódzkodás (társ / lábtámasz)', 'Assisted Pull-up (partner / foot support)', 'strength', 'saját testsúly', 'hát', 'reps'),
  ('Segített tolódzkodás gépen',           'Assisted Dip Machine',          'strength', 'gép',            'mell',   'weight_reps'),
  ('Negatív húzódzkodás',                  'Negative Pull-up',              'strength', 'saját testsúly', 'hát',    'reps'),
  ('Gumiszalagos húzódzkodás',             'Band-assisted Pull-up',         'strength', 'egyéb',          'hát',    'reps'),
  ('Lapockahúzás függésben',               'Scapular Pull-up',              'strength', 'saját testsúly', 'hát',    'reps'),
  ('Gumiszalag széthúzás',                 'Band Pull-apart',               'strength', 'egyéb',          'váll',   'reps'),
  ('Y-T-W emelés',                         'Y-T-W Raise',                   'strength', 'kézisúlyzó',     'váll',   'weight_reps'),
  ('Külső rotáció csigán',                 'Cable External Rotation',       'strength', 'kábel',          'váll',   'weight_reps'),
  ('Superman',                             'Superman',                      'strength', 'saját testsúly', 'hát',    'reps'),
  -- LÁB
  ('Guggolás saját testsúllyal',           'Bodyweight Squat',              'strength', 'saját testsúly', 'láb',    'reps'),
  ('Falnál ülés (wall sit)',               'Wall Sit',                      'strength', 'saját testsúly', 'láb',    'time'),
  ('Ugró guggolás',                        'Jump Squat',                    'strength', 'saját testsúly', 'láb',    'reps'),
  ('Dobozra ugrás (box jump)',             'Box Jump',                      'strength', 'egyéb',          'láb',    'reps'),
  ('Oldalkitörés',                         'Lateral Lunge',                 'strength', 'kézisúlyzó',     'láb',    'weight_reps'),
  ('Sissy guggolás',                       'Sissy Squat',                   'strength', 'saját testsúly', 'láb',    'reps'),
  ('Vádliemelés saját testsúllyal',        'Bodyweight Calf Raise',         'strength', 'saját testsúly', 'láb',    'reps'),
  ('Egylábas vádliemelés kézisúlyzóval',   'Single-leg Dumbbell Calf Raise','strength', 'kézisúlyzó',     'láb',    'weight_reps'),
  ('Kopenhágai plank',                     'Copenhagen Plank',              'strength', 'saját testsúly', 'láb',    'time'),
  -- HAS / TÖRZS
  ('Térdemelés függésben',                 'Hanging Knee Raise',            'strength', 'saját testsúly', 'has',    'reps'),
  ('Fekvő lábemelés',                      'Lying Leg Raise',               'strength', 'saját testsúly', 'has',    'reps'),
  ('Kerékpáros hasprés',                   'Bicycle Crunch',                'strength', 'saját testsúly', 'has',    'reps'),
  ('Dead bug',                             'Dead Bug',                      'strength', 'saját testsúly', 'has',    'reps'),
  ('Bird dog',                             'Bird Dog',                      'strength', 'saját testsúly', 'has',    'reps'),
  ('Hollow hold',                          'Hollow Body Hold',              'strength', 'saját testsúly', 'has',    'time'),
  ('L-ülés',                               'L-sit',                         'strength', 'saját testsúly', 'has',    'time'),
  ('Hegymászó (mountain climber)',         'Mountain Climber',              'strength', 'saját testsúly', 'has',    'reps'),
  ('Ablaktörlő (függésben vagy fekve)',    'Windshield Wiper',              'strength', 'saját testsúly', 'has',    'reps'),
  -- KONDI, KARDIÓ, MOBILITÁS
  ('Medicinlabda csapás (ball slam)',      'Medicine Ball Slam',            'strength', 'egyéb',          'egyéb',  'reps'),
  ('Kötélhullámzás (battle rope)',         'Battle Ropes',                  'cardio',   'egyéb',          'kardió', 'time'),
  ('Terpeszugrás (jumping jack)',          'Jumping Jacks',                 'cardio',   'saját testsúly', 'kardió', 'time'),
  ('Túrázás',                              'Hiking',                        'cardio',   'egyéb',          'kardió', 'distance_time'),
  ('Nyújtás / mobilitás',                  'Stretching / Mobility',         'cardio',   'egyéb',          'egyéb',  'time'),
  ('SMR hengerezés',                       'Foam Rolling',                  'cardio',   'egyéb',          'egyéb',  'time')
on conflict (name) do nothing;

notify pgrst, 'reload schema';
