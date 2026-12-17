import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && key)

const CODE_KEY = 'edzesnaplo.groupCode'
let client: SupabaseClient | null = null
let clientCode: string | null = null

export function getGroupCode(): string | null {
  return localStorage.getItem(CODE_KEY)
}

export function setGroupCode(code: string | null) {
  if (code) localStorage.setItem(CODE_KEY, code)
  else localStorage.removeItem(CODE_KEY)
}

/** Supabase kliens, amely minden kérésben elküldi a csoportkódot. */
export function db(code = getGroupCode()): SupabaseClient {
  if (!url || !key) throw new Error('Hiányzik a Supabase beállítás (.env)')
  if (!client || clientCode !== code) {
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { 'x-group-code': code ?? '' } },
    })
    clientCode = code
  }
  return client
}

export async function checkGroupCode(code: string): Promise<boolean> {
  const { data, error } = await db(code).rpc('check_group_code', { code })
  if (error) throw error
  return data === true
}

/** Hibát dob, ha a lekérdezés nem sikerült, különben visszaadja az adatot. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function must<T = any>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}
