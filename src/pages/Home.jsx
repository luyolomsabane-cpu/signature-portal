import WeekCalendar from '../components/WeekCalendar.jsx'
import { useJobs } from '../components/jobs.jsx'
import { alerts, balances, owing, lateCorporate } from '../components/rules.js'
import { Row } from '../components/ui.jsx'
import { fmtDate, parse, today, addDays, ymd, daysSince, R } from '../util.js'

export default function Home(ctx) {
  const { data, owner, go } = ctx
  const J = useJobs(ctx)
  const t = ymd(today()), wk = ymd(addDays(today(), 7))
  const week = data.jobs.filter((j) => j.shoot_date && j.stage >= 1 && j.shoot_date >= t && j.shoot_date <= wk)
  const due = data.jobs.filter((j) => j.stage === 3 || j.stage === 4).sort((a, b) => (a.due_date || '9').localeCompare(b.due_date || '9'))
  const b = owner ? balances(data) : {}
  const owed = owner ? data.jobs.filter((j) => owing(j, b[j.id])).sort((x, y) => daysSince(b[y.id].sent) - daysSince(b[x.id].sent)) : []
  const al = alerts(data, owner)
  return <>
    <WeekCalendar jobs={data.jobs} onJob={J.edit} />
    <div className="grid" style={{ marginTop: 20 }}>
      <div className="box"><h3>Shoots in the next 7 days</h3>{week.length ? week.map((j) => <Row key={j.id} title={j.client} sub={[j.package, j.location].filter(Boolean).join(' · ')}><span className="tag">{fmtDate(j.shoot_date)}</span></Row>) : <p className="empty">No shoots this week.</p>}</div>
      <div className="box"><h3>What's due</h3>{due.length ? due.map((j) => <Row key={j.id} title={j.client} sub={j.package}><span className="tag">{j.stage === 3 ? 'Start editing' : 'Edit'}{j.due_date ? ' by ' + fmtDate(j.due_date) : ''}</span></Row>) : <p className="empty">Nothing due.</p>}</div>
      {owner && <div className="box"><h3>Money to follow up</h3>{owed.slice(0, 4).map((j) => <Row key={j.id} title={j.client} sub={daysSince(b[j.id].sent) + ' days since invoice'}><span className={'tag' + (lateCorporate(j, b[j.id]) ? ' bad' : '')}>{R(b[j.id].total - b[j.id].paid)}</span></Row>)}{!owed.length && <p className="empty">Nobody owes you anything.</p>}<p><button onClick={() => go('money')}>See all {owed.length}</button></p></div>}
    </div>
    <h2>Alerts</h2>
    <div className="alerts">{al.length ? al.map(([c, h, txt], i) => <div key={i} className={'alert ' + c}><b>{h}</b>{txt}</div>) : <div className="alert info"><b>All clear</b>Nothing needs you right now.</div>}</div>
    {J.modal}
  </>
}
