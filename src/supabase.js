import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
export const configured = Boolean(url && key)
export const supabase = configured ? createClient(url, key) : null

// Google gives the calendar token only at sign-in, so keep it for this browser.
const TOKEN = 'sfp-google-token'
export const saveGoogleToken = (t) => { try { if (t) localStorage.setItem(TOKEN, t) } catch {} }
export const googleToken = () => { try { return localStorage.getItem(TOKEN) } catch { return null } }
export const clearGoogleToken = () => { try { localStorage.removeItem(TOKEN) } catch {} }

export function signInWithGoogle() {
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      scopes: 'https://www.googleapis.com/auth/calendar.readonly',
      queryParams: { access_type: 'offline', prompt: 'consent' },
    },
  })
}
