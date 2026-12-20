import { useEffect, useMemo, useState } from 'react'
import { googleToken, signInWithGoogle, clearGoogleToken } from '../supabase.js'
import { SERVICE_COLOURS, SERVICE_DEFAULTS } from '../config.js'
import { pad, ymd, parse, today, addDays } from '../util.js'

const H0 = 7, H1 = 21, PX = 40
const sunday = (off) => { const d = today(); d.setDate(d.getDate() - d.getDay() + 7 * off); return d }

function norm(e) {
  const sv = e.start?.dateTime || e.start?.date, ev = e.end?.dateTime || e.end?.date
  if (!sv) return []
  const t = e.summary || 'Busy', link = typeof e.htmlLink === 'string' && e.htmlLink.startsWith('https://') ? e.htmlLink : ''
  if (sv.length <= 10) {
    const out = [], a = parse(sv); let b = ev ? parse(ev.slice(0, 10)) : addDays(a, 1); if (b <= a) b = addDays(a, 1)
    for (let d = new Date(a); d < b && out.length < 62; d.setDate(d.getDate() + 1)) out.push({ g: 1, all: 1, t, date: ymd(d), link })
    return out
  }
  const sd = new Date(sv), ed = ev ? new Date(ev) : new Date(sd.getTime() + 36e5), s = sd.getHours() + sd.getMinutes() / 60
  return [{ g: 1, t, date: ymd(sd), s, l: Math.min(Math.max((ed - sd) / 36e5, 0.5), 24 - s), link }]
}

export default function WeekCalendar({ jobs, onJob }) {
  const [off, setOff] = useState(0)
  const [g, setG] = useState({ events: [], note: 'Loading your Google Calendar…', at: null })
  const [open, setOpen] = useState(null)
  const from = sunday(off - 1), to = sunday(off + 4)
  const key = ymd(from)

  useEffect(() => {
    const tok = googleToken()
    if (!tok) { setG({ events: [], note: 'Connect Google Calendar to see your events here.', need: true }); return }
    let stop = false
    const load = async () => {
      const u = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events')
      u.search = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '250' })
      try {
        const r = await fetch(u, { headers: { Authorization: 'Bearer ' + tok } })
        if (r.status === 401) { clearGoogleToken(); if (!stop) setG({ events: [], note: 'Your Google Calendar connection has expired. Reconnect to see your events.', need: true }); return }
        if (!r.ok) throw new Error(r.status)
        const j = await r.json(), at = new Date()
        if (!stop) setG({ events: (j.items || []).flatMap(norm), note: 'Google Calendar · updated ' + pad(at.getHours()) + ':' + pad(at.getMinutes()) })
      } catch (e) { if (!stop) setG((x) => ({ ...x, note: 'Could not load Google Calendar just now. It will try again shortly.' })) }
    }
    load(); const t = setInterval(load, 300000)
    return () => { stop = true; clearInterval(t) }
  }, [key])

  const days = useMemo(() => [...Array(7)].map((_, i) => addDays(sunday(off), i)), [off])
  const jobEvents = jobs.filter((j) => j.shoot_date && j.stage >= 1).map((j) => {
    const [d0, l0] = SERVICE_DEFAULTS[j.service] || [9, 2]
    const s = j.start_time ? Number(j.start_time.slice(0, 2)) + Number(j.start_time.slice(3, 5)) / 60 : d0
    return { id: j.id, t: j.client, sub: j.package, date: j.shoot_date, s, l: Number(j.hours) || l0, c: SERVICE_COLOURS[j.service], tent: j.stage < 2 }
  })
  const evs = [...jobEvents, ...g.events]
  const now = new Date(), nowH = now.getHours() + now.getMinutes() / 60, tk = ymd(today())
  const title = off === 0 ? 'This week' : days[0].toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' }) + ' to ' + days[6].toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })

  return (
    <div className="box cal">
      <div className="calbar"><h3>{title}</h3><button onClick={() => setOff(off - 1)} aria-label="Previous week">‹</button><button onClick={() => setOff(0)}>Today</button><button onClick={() => setOff(off + 1)} aria-label="Next week">›</button></div>
      <p className="gsrc" style={{ padding: '0 14px 8px', margin: 0 }}><i></i>{g.note} {g.need && <button className="small" onClick={signInWithGoogle} style={{ minHeight: 32 }}>Connect Google Calendar</button>}</p>
      <div className="cw">
        <div className="hrs">{[...Array(H1 - H0)].map((_, i) => <div key={i}>{i ? pad(H0 + i) + ':00' : ''}</div>)}</div>
        <div className="cdays">{days.map((d) => {
          const k = ymd(d), es = evs.filter((e) => e.date === k && !e.all), al = evs.filter((e) => e.date === k && e.all)
          return <div key={k} className={'cd' + (d.getDay() === 6 ? ' sat' : '') + (k === tk ? ' now' : '')}>
            <div className="ch"><small>{d.toLocaleDateString('en-ZA', { weekday: 'short' })}</small><b>{d.getDate()}</b></div>
            <div className="ad">{al[0] && <span title={al[0].t}>{al[0].t}{al.length > 1 ? ' +' + (al.length - 1) : ''}</span>}</div>
            <div className="cb" style={{ height: (H1 - H0) * PX }}>
              {es.map((e, i) => <button key={i} className={'ev' + (e.g ? ' g' : '')} onClick={() => (e.g ? setOpen(e) : onJob(e.id))}
                style={{ top: Math.max(0, (e.s - H0) * PX), height: Math.max(22, Math.min(e.l, H1 - e.s) * PX - 2), background: e.g ? undefined : e.c, opacity: e.tent ? 0.55 : 1, borderStyle: e.tent ? 'dashed' : undefined }}>
                <b>{e.t}</b>{pad(Math.floor(e.s))}:{pad(Math.round((e.s % 1) * 60))}{e.sub ? ' · ' + e.sub : ''}</button>)}
              {k === tk && nowH >= H0 && nowH < H1 && <div className="nowl" style={{ top: (nowH - H0) * PX }} />}
            </div>
          </div>
        })}</div>
      </div>
      {open && <div className="alert info" style={{ margin: 12 }}><b>{open.t}</b>{open.all ? 'All day' : pad(Math.floor(open.s)) + ':' + pad(Math.round((open.s % 1) * 60))} · {open.date} {open.link && <a href={open.link} target="_blank" rel="noopener">Open in Google Calendar</a>} <button className="small" style={{ minHeight: 32, marginLeft: 8 }} onClick={() => setOpen(null)}>Close</button></div>}
    </div>
  )
}
