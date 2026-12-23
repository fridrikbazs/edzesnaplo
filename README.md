# SportSörKör (edzésnapló)

Közös edzéskövető webapp egy kis baráti társaságnak: konditermi edzések (súly × ismétlés), futás, sablonok, előzmények és egymás eredményei. Telefonon a kezdőképernyőre tehető (PWA).

- **Frontend:** React + TypeScript + Vite + Tailwind CSS
- **Adatbázis:** Supabase (ingyenes csomag), PostgreSQL
- **Tárhely:** Vercel (ingyenes Hobby csomag)
- **Belépés:** közös csoportkód + név kiválasztása, e-mail nélkül

## Beállítás

### 1. Supabase

1. [supabase.com](https://supabase.com) → New project (Free plan, régió: Central EU).
2. **SQL Editor** → New query → másold be a [`supabase/schema.sql`](supabase/schema.sql) tartalmát.
   - Előtte írd át benne a csoportkódot (`IRD-AT-EZT-A-KODOT`) egy hosszabb, nehezen kitalálható kódra.
   - És a 4 tag nevét (`Tag 1` … `Tag 4`).
3. Run.
4. Ugyanígy futtasd le sorban a frissítéseket is: [`supabase/002_profile.sql`](supabase/002_profile.sql) (profil adatok), [`supabase/003_exercises.sql`](supabase/003_exercises.sql) (angol nevek, ~160 gyakorlat), [`supabase/004_social_plans.sql`](supabase/004_social_plans.sql) (lájk, komment, heti terv), [`supabase/005_rating.sql`](supabase/005_rating.sql) (nehézség-értékelés), [`supabase/006_invites_push.sql`](supabase/006_invites_push.sql) (edzésmeghívások, értesítések), [`supabase/007_reminders.sql`](supabase/007_reminders.sql) (kezdési időpont, emlékeztetők időzítése), [`supabase/008_more_exercises.sql`](supabase/008_more_exercises.sql) (+50 gyakorlat: függés, alkar, saját testsúlyos, törzs).
5. **Project Settings → API**: innen kell a *Project URL* és az *anon public* kulcs.

Később a csoportkód cseréje (SQL Editorban):

```sql
update private.app_settings set group_code = 'uj-kod' where id = 1;
```

Új tag felvétele:

```sql
insert into public.members (name, color) values ('Név', '#a855f7');
```

### 2. Vercel

1. [vercel.com](https://vercel.com) → Sign up with GitHub (Hobby, ingyenes).
2. Add New → Project → válaszd az `edzesnaplo` repót → Import.
3. Environment Variables:
   - `VITE_SUPABASE_URL` = a Project URL
   - `VITE_SUPABASE_ANON_KEY` = az anon public kulcs
4. Deploy. A kapott címet (pl. `edzesnaplo.vercel.app`) oszd meg a többiekkel.

### 3. Telefonra

Nyisd meg a címet → böngésző menü → **Hozzáadás a kezdőképernyőhöz** (Android: Chrome/Samsung Internet, iPhone: Safari → Megosztás).

## Fejlesztés

```bash
npm install
cp .env.example .env.local   # töltsd ki
npm run dev
```

## Felépítés

```
src/
  pages/        képernyők (Főoldal, Edzés, Előzmények, Sablonok, Gyakorlatok)
  components/   közös elemek
  lib/
    api.ts      adatbázis műveletek
    format.ts   számítások: volumen, becsült 1RM (Epley), tempó
    store.tsx   tagok, gyakorlatok, bejelentkezett tag
supabase/
  schema.sql    táblák, jogosultság, alap gyakorlatok
```

Adatmodell: edzés (`sessions`) → gyakorlatok (`session_exercises`) → sorozatok (`sets`). A futás is egy gyakorlat (`tracking_type = distance_time`), így minden statisztika ugyanabból a szerkezetből számolható. A sablonok (`templates`) külön vannak, a módosításuk nem érinti a régi edzéseket.

A biztonság: minden kérés az `x-group-code` fejlécben küldi a csoportkódot, és az adatbázis sor szintű szabályai (RLS) csak egyező kóddal engednek olvasni és írni.

## Push értesítések (edzésmeghívás)

1. Generálj egy VAPID kulcspárt: `npx web-push generate-vapid-keys`.
2. Vercel → a projekt → Settings → Environment Variables: `VITE_VAPID_PUBLIC_KEY` = a public key, `VAPID_PRIVATE_KEY` = a private key (ez titkos, csak a Vercelen legyen). Opcionális: `VAPID_SUBJECT` (pl. `mailto:...`).
3. Redeploy. Az appban: Profil → Értesítések ezen az eszközön → bekapcsolás. iPhone-on csak a kezdőképernyőre tett appból működik (iOS 16.4+).

A küldést az [`api/push.js`](api/push.js) Vercel függvény végzi; a csoportkódot ellenőrzi, a lejárt feliratkozásokat törli. Kulcsok nélkül a meghívások működnek, csak értesítés nem megy ki.

### Emlékeztetők

A [`supabase/007_reminders.sql`](supabase/007_reminders.sql) bekapcsolja a Supabase `pg_cron` és `pg_net` bővítményét, és 10 percenként meghívja az [`api/reminders.js`](api/reminders.js) függvényt (`https://edzesnaplo-alpha.vercel.app/api/reminders`; ha más az app címe, az SQL-ben írd át). Ez az edzés napján reggel 7-kor és a kezdés előtt kb. 1 órával küld értesítést (heti terv napja a megadott időponttal, illetve elfogadott közös edzés). Mindegyik csak egyszer megy ki (`reminder_log`). A futóterv napjairól is jön reggeli emlékeztető.

Ha nem jönnek: futtasd le a [`supabase/016_reminder_check.sql`](supabase/016_reminder_check.sql) fájlt. Újra beállítja az időzítőt, és kiírja, mi volt vele a baj. Utána az állapot a Profil → Értesítés → „Teszt értesítés” gombbal is látszik.
