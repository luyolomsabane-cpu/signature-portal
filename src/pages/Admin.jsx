import { useState } from 'react'
import { supabase } from '../supabase.js'
import { Modal, Field, Row } from '../components/ui.jsx'
import { daysSince, fmtDate } from '../util.js'

export default function Admin({ data, reload, notify }) {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ what: '', authority: 'SARS', due_date: '' })
  const list = [...data.deadlines].sort((a, b) => a.done - b.done || a.due_date.localeCompare(b.due_date))
  const soon = data.deadlines.filter((d) => !d.done && -daysSince(d.due_date) <= 90).length
  const toggle = async (d) => { const { error } = await supabase.from('deadlines').update({ done: !d.done }).eq('id', d.id); if (error) notify(error.message); else reload() }
  const del = async (d) => { const { error } = await supabase.from('deadlines').delete().eq('id', d.id); if (error) notify(error.message); else reload() }
  const save = async (e) => { e.preventDefault(); const { error } = await supabase.from('deadlines').insert(f); if (error) return notify(error.message); setOpen(false); setF({ what: '', authority: 'SARS', due_date: '' }); reload() }
  return <>
    <div className="toolbar"><h2>Business admin</h2><button className="pri" onClick={() => setOpen(true)}>Add a deadline</button></div>
    <p className="muted">{soon ? `${soon} due in the next 90 days` : 'Nothing due in the next 90 days'}</p>
    <div className="box">{list.map((d) => { const n = -daysSince(d.due_date); return <Row key={d.id} title={<span style={d.done ? { textDecoration: 'line-through', opacity: 0.6 } : null}>{d.what}</span>} sub={`${d.authority} · due ${fmtDate(d.due_date)}`}>
      {d.done ? <span className="tag">Done</span> : n < 0 ? <span className="tag bad">{-n} days late</span> : <span className={'tag' + (n <= 30 ? ' bad' : '')}>{n} days left</span>}
      <button onClick={() => toggle(d)}>{d.done ? 'Undo' : 'Mark done'}</button><button onClick={() => del(d)}>Delete</button></Row> })}
      {!list.length && <p className="empty">No deadlines yet. Add your CIPC annual return date and SARS dates from eFiling.</p>}</div>
    <Modal open={open} onClose={() => setOpen(false)}>
      <form onSubmit={save}><h3>Add a deadline</h3>
        <Field label="What is due"><input id="d-what" required value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} /></Field>
        <div className="two"><Field label="Who for"><select id="d-who" value={f.authority} onChange={(e) => setF({ ...f, authority: e.target.value })}>{['SARS', 'CIPC', 'Municipality', 'Other'].map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Due date"><input id="d-date" type="date" required value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} /></Field></div>
        <div className="acts"><button type="button" onClick={() => setOpen(false)}>Cancel</button><button className="pri">Save</button></div></form>
    </Modal>
  </>
}
