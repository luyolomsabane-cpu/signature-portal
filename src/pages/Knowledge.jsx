import { useState } from 'react'
import { supabase } from '../supabase.js'
import { Modal, Field, CopyButton } from '../components/ui.jsx'

const KINDS = ['Price guide', 'Email template', 'Checklist']

export default function Knowledge({ data, owner, reload, notify }) {
  const [q, setQ] = useState(''), [edit, setEdit] = useState(null)
  const ql = q.toLowerCase()
  const save = async (e) => {
    e.preventDefault()
    const rec = { kind: edit.kind, title: edit.title, body: edit.body, updated_at: new Date().toISOString() }
    const { error } = edit.id ? await supabase.from('knowledge').update(rec).eq('id', edit.id) : await supabase.from('knowledge').insert(rec)
    if (error) return notify(error.message); setEdit(null); reload()
  }
  const del = async () => { const { error } = await supabase.from('knowledge').delete().eq('id', edit.id); if (error) return notify(error.message); setEdit(null); reload() }
  const groups = KINDS.map((k) => [k, data.knowledge.filter((x) => x.kind === k && (x.title + ' ' + x.body).toLowerCase().includes(ql))]).filter(([, v]) => v.length)
  return <>
    <div className="toolbar"><h2>Knowledge</h2>{owner && <button className="pri" onClick={() => setEdit({ kind: KINDS[0], title: '', body: '' })}>Add</button>}</div>
    <input type="search" placeholder="Search guides, templates and checklists" aria-label="Search knowledge" value={q} onChange={(e) => setQ(e.target.value)} />
    <div style={{ marginTop: 12 }}>{groups.length ? groups.map(([k, items]) => <div className="box" style={{ marginBottom: 12 }} key={k}><h3>{k}s</h3>
      {items.map((x) => <details key={x.id}><summary>{x.title}</summary><pre>{x.body}</pre><p className="right"><CopyButton text={x.body} />{owner && <button onClick={() => setEdit(x)}>Edit</button>}</p></details>)}</div>)
      : <p className="empty">Nothing matches.</p>}</div>
    <Modal open={Boolean(edit)} onClose={() => setEdit(null)}>
      {edit && <form onSubmit={save}><h3>{edit.id ? 'Edit' : 'Add'}</h3>
        <div className="two"><Field label="Type"><select id="k-kind" value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value })}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></Field>
          <Field label="Title"><input id="k-title" required value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field></div>
        <Field label="Text"><textarea id="k-body" rows="10" required value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} /></Field>
        <div className="acts">{edit.id && <button type="button" onClick={del} style={{ marginRight: 'auto' }}>Delete</button>}<button type="button" onClick={() => setEdit(null)}>Cancel</button><button className="pri">Save</button></div></form>}
    </Modal>
  </>
}
