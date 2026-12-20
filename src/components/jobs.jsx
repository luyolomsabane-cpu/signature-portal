import { useState } from 'react'
import { supabase } from '../supabase.js'
import { SERVICES, SOURCES, STAGES, SERVICE_DEFAULTS, SATURDAY_LIMIT } from '../config.js'
import { isSaturday, fmtDate, pad, ymd, today } from '../util.js'
import { Modal, Field } from './ui.jsx'
import { saturdaysBooked } from './rules.js'

// One place for editing and moving jobs, used by Home and Jobs.
export function useJobs({ data, owner, reload, notify }) {
  const [dlg, setDlg] = useState(null)
  const money = (id) => data.money.find((m) => m.job_id === id)

  async function setStage(j, to, force) {
    if (to < 0 || to > 6) return
    if (to >= 2 && j.stage < 2 && isSaturday(j.shoot_date) && !force && saturdaysBooked(data.jobs, j.shoot_date.slice(0, 7), j.id) >= SATURDAY_LIMIT) { setDlg({ kind: 'sat', j, to }); return }
    const { error } = await supabase.from('jobs').update({ stage: to }).eq('id', j.id)
    if (error && /DEPOSIT_REQUIRED/.test(error.message)) { if (owner) setDlg({ kind: 'dep', j, to }); else notify('This job needs a deposit first. Ask Luyolo or Sally to record it.'); return }
    if (error) { notify('Could not move the job: ' + error.message); return }
    reload()
  }

  async function saveDeposit(j, to, amount) {
    const m = money(j.id)
    const { error } = await supabase.from('job_money').upsert({ job_id: j.id, total: m?.total || 0, deposit: amount, invoice_sent: m?.invoice_sent || ymd(today()) })
    if (error) { notify(error.message); return }
    await supabase.from('payments').insert({ job_id: j.id, paid_on: ymd(today()), client: j.client, method: 'EFT', amount, invoice: 'deposit-' + j.id })
    setDlg(null); await setStage({ ...j }, to, true)
  }

  async function saveJob(form) {
    const rec = { client: form.client, first_name: form.first_name || form.client.split(' ')[0], service: form.service, package: form.package || null, shoot_date: form.shoot_date || null,
      start_time: form.start_time || null, hours: form.hours ? Number(form.hours) : null, location: form.location || null, source: form.source, due_date: form.due_date || null, pixieset_url: form.pixieset_url || null, notes: form.notes || null }
    let id = form.id
    if (id) { const { error } = await supabase.from('jobs').update(rec).eq('id', id); if (error) return notify(error.message) }
    else { const { data: row, error } = await supabase.from('jobs').insert(rec).select().single(); if (error) return notify(error.message); id = row.id }
    if (owner) {
      const { error } = await supabase.from('job_money').upsert({ job_id: id, total: Number(form.total) || 0, deposit: Number(form.deposit) || 0, invoice_sent: form.invoice_sent || null })
      if (error) return notify(error.message)
      if (Number(form.deposit) > 0 && !data.payments.some((p) => p.job_id === id && p.invoice === 'deposit-' + id))
        await supabase.from('payments').insert({ job_id: id, paid_on: ymd(today()), client: form.client, method: 'EFT', amount: Number(form.deposit), invoice: 'deposit-' + id })
    }
    setDlg(null); notify('Saved'); reload()
  }

  async function removeJob(id) { const { error } = await supabase.from('jobs').delete().eq('id', id); if (error) return notify(error.message); setDlg(null); reload() }

  const edit = (id) => { const j = data.jobs.find((x) => x.id === id); setDlg({ kind: 'edit', j: j || null }) }

  const modal = (
    <Modal open={Boolean(dlg)} onClose={() => setDlg(null)}>
      {dlg?.kind === 'edit' && <JobForm j={dlg.j} m={dlg.j && money(dlg.j.id)} owner={owner} onSave={saveJob} onCancel={() => setDlg(null)} onDelete={owner && dlg.j ? () => removeJob(dlg.j.id) : null} />}
      {dlg?.kind === 'dep' && <DepositForm j={dlg.j} m={money(dlg.j.id)} onSave={(a) => saveDeposit(dlg.j, dlg.to, a)} onCancel={() => setDlg(null)} />}
      {dlg?.kind === 'sat' && <>
        <h3>That's a third Saturday</h3><p>{fmtDate(dlg.j.shoot_date)} would go over your limit of {SATURDAY_LIMIT} Saturdays this month.</p>
        <div className="acts"><button onClick={() => setDlg(null)}>Keep it where it is</button><button className="pri" onClick={() => { const { j, to } = dlg; setDlg(null); setStage(j, to, true) }}>Book it anyway</button></div>
      </>}
    </Modal>
  )
  return { edit, add: () => setDlg({ kind: 'edit', j: null }), setStage, modal }
}

function DepositForm({ j, m, onSave, onCancel }) {
  const suggested = m?.total ? Math.round(m.total * (j.service === 'Weddings' ? 0.25 : 0.5)) : ''
  const [v, setV] = useState(String(suggested))
  return <form onSubmit={(e) => { e.preventDefault(); if (Number(v) > 0) onSave(Number(v)) }}>
    <h3>Deposit first</h3><p>{j.client} can't be marked as booked until the deposit is in.</p>
    <Field label="Deposit received (R)"><input id="dep" type="number" inputMode="decimal" step="0.01" value={v} onChange={(e) => setV(e.target.value)} required /></Field>
    <div className="acts"><button type="button" onClick={onCancel}>Cancel</button><button className="pri">Save deposit and move</button></div>
  </form>
}

function JobForm({ j, m, owner, onSave, onCancel, onDelete }) {
  const [f, setF] = useState(() => ({ id: j?.id, client: j?.client || '', first_name: j?.first_name || '', service: j?.service || 'Weddings', package: j?.package || '', shoot_date: j?.shoot_date || '',
    start_time: j?.start_time?.slice(0, 5) || pad((SERVICE_DEFAULTS[j?.service || 'Weddings'] || [9])[0]) + ':00', hours: j?.hours ?? (SERVICE_DEFAULTS[j?.service || 'Weddings'] || [0, 2])[1], location: j?.location || '',
    source: j?.source || 'Instagram', due_date: j?.due_date || '', pixieset_url: j?.pixieset_url || '', notes: j?.notes || '', total: m?.total ?? '', deposit: m?.deposit ?? '', invoice_sent: m?.invoice_sent || '' }))
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return <form onSubmit={(e) => { e.preventDefault(); onSave(f) }}>
    <h3>{j ? 'Edit job' : 'Add a job'}</h3>
    {j && <p className="muted small">Stage: {STAGES[j.stage]}</p>}
    <Field label="Client"><input id="j-client" required value={f.client} onChange={set('client')} /></Field>
    <div className="two"><Field label="First name for emails"><input id="j-first" value={f.first_name} onChange={set('first_name')} /></Field>
      <Field label="Service"><select id="j-service" value={f.service} onChange={set('service')}>{SERVICES.map((s) => <option key={s}>{s}</option>)}</select></Field></div>
    <Field label="Package or details"><input id="j-package" value={f.package} onChange={set('package')} /></Field>
    <div className="two"><Field label="Shoot date"><input id="j-date" type="date" value={f.shoot_date} onChange={set('shoot_date')} /></Field>
      <Field label="Location"><input id="j-loc" value={f.location} onChange={set('location')} /></Field></div>
    <div className="two"><Field label="Start time"><input id="j-time" type="time" value={f.start_time} onChange={set('start_time')} /></Field>
      <Field label="Hours"><input id="j-hours" type="number" step="0.5" min="0.5" inputMode="decimal" value={f.hours} onChange={set('hours')} /></Field></div>
    <div className="two"><Field label="Where did they find you?"><select id="j-source" value={f.source} onChange={set('source')}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></Field>
      <Field label="Edit or delivery due"><input id="j-due" type="date" value={f.due_date} onChange={set('due_date')} /></Field></div>
    {owner && <>
      <div className="two"><Field label="Total (R)"><input id="j-total" type="number" step="0.01" inputMode="decimal" value={f.total} onChange={set('total')} /></Field>
        <Field label="Deposit received (R)"><input id="j-dep" type="number" step="0.01" inputMode="decimal" value={f.deposit} onChange={set('deposit')} /></Field></div>
      <Field label="Invoice sent on"><input id="j-sent" type="date" value={f.invoice_sent} onChange={set('invoice_sent')} /></Field>
    </>}
    <Field label="Pixieset invoice or gallery link"><input id="j-px" type="url" value={f.pixieset_url} onChange={set('pixieset_url')} placeholder="https://" /></Field>
    <Field label="Notes"><textarea id="j-notes" rows="3" value={f.notes} onChange={set('notes')} /></Field>
    <div className="acts">{onDelete && <button type="button" onClick={onDelete} style={{ marginRight: 'auto' }}>Delete</button>}<button type="button" onClick={onCancel}>Cancel</button><button className="pri">Save</button></div>
  </form>
}
