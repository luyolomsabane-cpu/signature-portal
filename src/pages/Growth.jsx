import { useState } from 'react'
import { supabase } from '../supabase.js'
import { Modal, Field } from '../components/ui.jsx'
import { SOURCES, PLATFORMS } from '../config.js'
import { R, ymd, today, financialYear, fmtLong } from '../util.js'

export default function Growth({ data, owner, reload, notify }) {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ platform: PLATFORMS[0], month: ymd(today()).slice(0, 7), count: '' })
  const fy = financialYear(), fs = ymd(fy.start), t = ymd(today())
  const income = data.payments.filter((p) => p.paid_on >= fs && p.paid_on <= t).reduce((s, p) => s + Number(p.amount), 0)
  const goal = Number(data.settings.find((s) => s.key === 'revenue_goal')?.value) || 0
  const done = (today() - fy.start) / (fy.end - fy.start), pace = goal * done
  const monthsLeft = Math.max(0, Math.ceil((fy.end - today()) / (30.44 * 864e5)))
  const fyJobs = data.jobs.filter((j) => j.created_at.slice(0, 10) >= fs)
  const booked = fyJobs.filter((j) => j.stage >= 2).length
  const src = SOURCES.map((s) => [s, fyJobs.filter((j) => j.source === s).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]), mx = src[0]?.[1] || 1
  const fol = PLATFORMS.map((p) => { const r = data.followers.filter((x) => x.platform === p).sort((a, b) => a.month.localeCompare(b.month)); return [p, r[r.length - 2], r[r.length - 1]] })
  const save = async (e) => { e.preventDefault(); const { error } = await supabase.from('followers').upsert({ platform: f.platform, month: f.month + '-01', count: Number(f.count) }, { onConflict: 'platform,month' }); if (error) return notify(error.message); setOpen(false); reload() }
  return <>
    <h2>Growth</h2>
    <div className="grid">
      {owner && goal > 0 && <div className="box"><h3>Towards {R(goal)}</h3><p className="big">{R(income)}</p><div className="bar"><i style={{ width: Math.min(100, (income / goal) * 100) + '%' }} /></div>
        <p className="muted">Financial year {fmtLong(fy.start)} to {fmtLong(new Date(fy.end - 864e5))}. {Math.round((income / goal) * 100)}% of the goal, {R(Math.max(0, goal - income))} to go with about {monthsLeft} month{monthsLeft === 1 ? '' : 's'} left. {income >= pace ? 'Ahead of pace.' : 'Behind pace by ' + R(pace - income) + '.'}</p></div>}
      {owner && !goal && <div className="box"><h3>Income this financial year</h3><p className="big">{R(income)}</p><p className="muted">Add a revenue_goal in the settings table to track progress.</p></div>}
      <div className="box"><h3>Enquiries that became bookings</h3><p className="big">{fyJobs.length ? Math.round((booked / fyJobs.length) * 100) + '%' : '—'}</p><p className="muted">{booked} of {fyJobs.length} jobs added this financial year were booked with a deposit.</p></div>
    </div>
    <div className="grid" style={{ marginTop: 16 }}>
      <div className="box"><h3>Where enquiries come from</h3>{src.length ? src.map(([s, n]) => <div key={s} style={{ margin: '8px 0' }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{s}</span><span className="muted">{n}</span></div><div className="bar"><i style={{ width: (n / mx) * 100 + '%' }} /></div></div>) : <p className="empty">Add jobs with a source to see this.</p>}</div>
      <div className="box"><div className="toolbar" style={{ margin: 0 }}><h3 style={{ flex: 1 }}>Followers</h3>{owner && <button onClick={() => setOpen(true)}>Update</button>}</div>
        <table><thead><tr><th>Platform</th><th>Before</th><th>Latest</th><th>Change</th></tr></thead><tbody>{fol.map(([p, a, b]) => <tr key={p}><td>{p}</td><td>{a ? a.count.toLocaleString('en-ZA') : '—'}</td><td>{b ? b.count.toLocaleString('en-ZA') : '—'}</td><td>{a && b ? (b.count - a.count >= 0 ? '+' : '') + (b.count - a.count) : '—'}</td></tr>)}</tbody></table></div>
    </div>
    <Modal open={open} onClose={() => setOpen(false)}>
      <form onSubmit={save}><h3>Update follower count</h3>
        <div className="two"><Field label="Platform"><select id="f-plat" value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })}>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select></Field>
          <Field label="Month"><input id="f-month" type="month" value={f.month} onChange={(e) => setF({ ...f, month: e.target.value })} required /></Field></div>
        <Field label="Followers"><input id="f-count" type="number" inputMode="numeric" value={f.count} onChange={(e) => setF({ ...f, count: e.target.value })} required /></Field>
        <div className="acts"><button type="button" onClick={() => setOpen(false)}>Cancel</button><button className="pri">Save</button></div></form>
    </Modal>
  </>
}
