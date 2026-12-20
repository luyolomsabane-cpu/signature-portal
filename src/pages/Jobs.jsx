import { useState } from 'react'
import { useJobs } from '../components/jobs.jsx'
import { balances, lateCorporate } from '../components/rules.js'
import { STAGES } from '../config.js'
import { fmtDate, isSaturday, R } from '../util.js'

export default function Jobs(ctx) {
  const { data, owner } = ctx
  const J = useJobs(ctx)
  const [drag, setDrag] = useState(null), [over, setOver] = useState(null), [q, setQ] = useState('')
  const b = owner ? balances(data) : {}
  const jobs = data.jobs.filter((j) => !q || (j.client + ' ' + (j.package || '')).toLowerCase().includes(q.toLowerCase()))
  return <>
    <div className="toolbar"><h2>Jobs</h2><button className="pri" onClick={J.add}>Add a job</button></div>
    <input type="search" placeholder="Search clients" aria-label="Search jobs" value={q} onChange={(e) => setQ(e.target.value)} />
    <p className="muted">Drag a card to another column, or use the arrows on a phone. A job can't move to Deposit paid until a deposit is recorded.</p>
    <div className="board">{STAGES.map((s, i) => {
      const js = jobs.filter((j) => j.stage === i)
      return <div key={s} className={'col' + (over === i ? ' over' : '')} onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(i) } }} onDragLeave={() => setOver(null)}
        onDrop={(e) => { e.preventDefault(); setOver(null); const j = data.jobs.find((x) => x.id === drag); setDrag(null); if (j && j.stage !== i) J.setStage(j, i) }}>
        <h3>{s}<span className="muted">{js.length}</span></h3>
        {js.map((j) => { const m = b[j.id]; return <div key={j.id} className="job" draggable onDragStart={() => setDrag(j.id)} onDragEnd={() => { setDrag(null); setOver(null) }}>
          <div className="nm">{j.client}</div>
          <div className="muted">{j.service}{j.package ? ' · ' + j.package : ''}</div>
          <div className="muted">{j.shoot_date ? fmtDate(j.shoot_date) : 'No date yet'}{isSaturday(j.shoot_date) ? ' · Saturday' : ''}</div>
          {owner && m && m.total > 0 && <div className="muted">{R(m.paid)} of {R(m.total)} paid</div>}
          {owner && lateCorporate(j, m) && <span className="tag bad">Unpaid over 7 days</span>}
          <div className="mv"><button disabled={i === 0} onClick={() => J.setStage(j, i - 1)} aria-label="Move back">◀ Back</button><button onClick={() => J.edit(j.id)}>Edit</button><button disabled={i === 6} onClick={() => J.setStage(j, i + 1)} aria-label="Move forward">Next ▶</button></div>
        </div> })}
      </div>
    })}</div>
    {J.modal}
  </>
}
