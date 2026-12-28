import { useCallback, useEffect, useState } from 'react'
import { supabase, configured, signInWithGoogle, saveGoogleToken, clearGoogleToken } from './supabase.js'
import Home from './pages/Home.jsx'
import Jobs from './pages/Jobs.jsx'
import Money from './pages/Money.jsx'
import Admin from './pages/Admin.jsx'
import Knowledge from './pages/Knowledge.jsx'
import Growth from './pages/Growth.jsx'
import { Toast } from './components/ui.jsx'

const TABS = [['home', 'Home'], ['jobs', 'Jobs'], ['money', 'Money'], ['admin', 'Admin'], ['knowledge', 'Knowledge'], ['growth', 'Growth']]
const OWNER_TABS = ['money', 'admin']

export default function App() {
  const [session, setSession] = useState(undefined)
  const [me, setMe] = useState(undefined)
  const [data, setData] = useState(null)
  const [tab, setTab] = useState(() => (location.hash.slice(1) || 'home'))
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!configured) return
    supabase.auth.getSession().then(({ data }) => { saveGoogleToken(data.session?.provider_token); setSession(data.session) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { saveGoogleToken(s?.provider_token); setSession(s) })
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setMe(session === null ? null : undefined); return }
    const email = session.user.email
    supabase.from('team').select('*').ilike('email', email).maybeSingle().then(({ data }) => setMe(data || null))
  }, [session])

  const owner = me?.role === 'owner'

  const load = useCallback(async () => {
    if (!me) return
    const q = (t, order) => supabase.from(t).select('*').order(order || 'id')
    const parts = { jobs: q('jobs', 'shoot_date'), knowledge: q('knowledge', 'title'), followers: q('followers', 'month') }
    if (owner) Object.assign(parts, { money: q('job_money', 'job_id'), payments: q('payments', 'paid_on'), expenses: q('expenses', 'spent_on'), recurring: q('recurring_costs', 'name'), deadlines: q('deadlines', 'due_date'), settings: q('settings', 'key') })
    const keys = Object.keys(parts), res = await Promise.all(Object.values(parts))
    const out = { money: [], payments: [], expenses: [], recurring: [], deadlines: [], settings: [] }
    keys.forEach((k, i) => { out[k] = res[i].data || []; if (res[i].error) console.error(k, res[i].error) })
    setData(out)
  }, [me, owner])

  useEffect(() => { load() }, [load])
  useEffect(() => { const f = () => setTab(location.hash.slice(1) || 'home'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])

  if (!configured) return <div className="center"><div className="login box"><h1>Almost there</h1><p>The portal isn't connected to its database yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see README.md).</p></div></div>
  if (session === undefined || (session && me === undefined)) return <div className="center"><p className="muted">Loading…</p></div>
  if (!session) return <div className="center"><div className="login box"><div className="logo">Signature<small>Film &amp; Photo · operations</small></div><h1>Sign in</h1><p className="muted">Use the Google account the team added for you.</p><button className="pri" onClick={signInWithGoogle}>Sign in with Google</button></div></div>
  if (!me) return <div className="center"><div className="login box"><h1>No access yet</h1><p>{session.user.email} isn't on the team list. Ask an owner to add you.</p><button onClick={() => { clearGoogleToken(); supabase.auth.signOut() }}>Sign out</button></div></div>

  const tabs = TABS.filter(([k]) => owner || !OWNER_TABS.includes(k))
  const cur = tabs.some(([k]) => k === tab) ? tab : 'home'
  const go = (k) => { location.hash = k; scrollTo(0, 0) }
  const h = new Date().getHours()
  const ctx = { data, owner, me, reload: load, notify: setToast, go }
  const Page = { home: Home, jobs: Jobs, money: Money, admin: Admin, knowledge: Knowledge, growth: Growth }[cur]

  return (
    <>
      <header><div className="wrap">
        <div className="top">
          <div className="logo">Signature<small>Film &amp; Photo · operations</small></div>
          <div className="who"><button onClick={() => { clearGoogleToken(); supabase.auth.signOut() }}>Sign out</button></div>
        </div>
        <h1>{h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, {me.name}</h1>
      </div></header>
      <main className="wrap">{data ? <Page {...ctx} /> : <p className="muted">Loading your data…</p>}</main>
      <nav aria-label="Sections">{tabs.map(([k, l]) => <button key={k} aria-current={k === cur ? 'page' : undefined} onClick={() => go(k)}>{l}</button>)}</nav>
      <Toast text={toast} clear={() => setToast('')} />
    </>
  )
}
