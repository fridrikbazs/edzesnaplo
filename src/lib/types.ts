export type TrackingType = 'weight_reps' | 'reps' | 'distance_time' | 'time'

export interface Member {
  id: string
  name: string
  color: string
  sex: 'male' | 'female' | null
  birth_year: number | null
  height_cm: number | null
  body_weight_kg: number | null
  /** értesítési beállítások (009 SQL); hiányzó kulcs = bekapcsolva */
  notify_prefs?: Partial<Record<NotifyKind, boolean>> | null
  /** heti futó km cél (010 SQL) */
  weekly_km_goal?: number | null
  /** aktív futóiskola (013 SQL): { id, start: 'YYYY-MM-DD' (hétfő), weekdays } */
  run_plan?: { id: string; start: string; weekdays?: number[] } | null
  /** fájdalom / sérülés (015-ös SQL) */
  injuries?: { area: string; level: 'enyhe' | 'erős'; note?: string; since?: string }[] | null
}

export type NotifyKind = 'invite' | 'reminder' | 'social' | 'activity' | 'beer' | 'weekly' | 'fun'

export interface Exercise {
  id: string
  name: string
  name_en: string | null
  category: 'strength' | 'cardio'
  equipment: string
  muscle: string
  tracking_type: TrackingType
  created_by: string | null
}

export interface Template { id: string; member_id: string; name: string; notes: string | null; created_at: string }

export interface TemplateExercise {
  id: string
  template_id: string
  exercise_id: string
  position: number
  target_sets: number
  target_reps: number | null
  target_weight_kg: number | null
  /** szuperszett / kör csoport (012 SQL); azonos szám = egymás után, pihenő nélkül */
  superset_group?: number | null
}

export interface Session {
  id: string
  member_id: string
  template_id: string | null
  name: string
  started_at: string
  finished_at: string | null
  notes: string | null
  /** futásadatok (014-es SQL): átlag/max pulzus, lépésszám, szintemelkedés */
  avg_hr?: number | null
  max_hr?: number | null
  steps?: number | null
  elevation_m?: number | null
  /** honnan jött: kézi rögzítés, fájl import, Strava */
  source?: string | null
  external_id?: string | null
}

export type Rating = 'easy' | 'ok' | 'hard'

export interface SessionExercise { id: string; session_id: string; exercise_id: string; position: number; notes: string | null; rating?: Rating | null; superset_group?: number | null }

export interface WorkoutSet {
  id: string
  session_exercise_id: string
  set_number: number
  reps: number | null
  weight_kg: number | null
  distance_m: number | null
  duration_s: number | null
  is_warmup: boolean
  done: boolean
  /** érzett nehézség 6–10 (015-ös SQL), opcionális */
  rpe?: number | null
}

/** Egy edzés a gyakorlataival és sorozataival együtt. */
export interface SessionFull extends Session {
  session_exercises: (SessionExercise & { sets: WorkoutSet[] })[]
}

export interface SessionLike { session_id: string; member_id: string; created_at: string }
export interface SessionComment { id: string; session_id: string; member_id: string; body: string; created_at: string }

export interface Plan { id: string; member_id: string; name: string; active: boolean; created_at: string }
export interface PlanDay { id: string; plan_id: string; template_id: string; weekday: number | null; position: number; start_time?: string | null }

export type InviteStatus = 'pending' | 'accepted' | 'declined' | 'proposed'
export interface Invite {
  id: string
  from_member: string
  to_member: string
  template_id: string | null
  title: string
  starts_at: string
  status: InviteStatus
  proposed_at: string | null
  note: string | null
  created_at: string
  updated_at: string
}

export interface BeerDebt {
  id: string
  member_id: string
  week_start: string
  planned: number
  done: number
  rounds: number
  reason: string | null
  status: 'open' | 'paid' | 'excused'
  settled_by: string | null
  settled_at: string | null
  created_at: string
}

export interface BodyLog {
  id: string
  member_id: string
  logged_on: string
  weight_kg: number | null
  waist_cm: number | null
  chest_cm: number | null
  hip_cm: number | null
  arm_cm: number | null
  thigh_cm: number | null
  note: string | null
  created_at: string
}
