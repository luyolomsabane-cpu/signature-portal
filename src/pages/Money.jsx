import { useState } from 'react'
import { supabase } from '../supabase.js'
import { balances, owing, lateCorporate } from '../components/rules.js'
import { Modal, Field, Row, CopyButton } from '../components/ui.jsx'
import { EXPENSE_CATEGORIES, SERVICES, CORPORATE_SERVICES } from '../config.js'
import { R, R2, daysSince, ymd, today, financialYear, recurringEntries, parseCsv, fmtDate, parse } from '../util.js'

function reminder(j, owed) {
  const first = j.first_name || j.client.split(' ')[0]
  return CORPORATE_SERVICES.includes(j.service)
    ? `Hi ${first},\n\nI hope you are well. This is a reminder that the invoice for ${j.package || 'our recent work'} is still open, with ${R(owed)} outstanding.\n\nKindly let us know when payment will be made.\n\nKind regards\nLuyolo and Sally`
    : `Hi ${first},\n\nI hope you are well. Just a gentle reminder that ${R(owed)} is still outstanding for your ${j.package || 'booking'}.\n\nLet us know if you have any questions. We've got you.\n\nKind regards\nLuyolo and Sally`
}

export default function Money({ data, reload, notify }) {
  const [dlg, setDlg] = useState(null)
  const b = balances(data)
  const owed = data.jobs.filter((j) => owing(j, b[j.id])).sort((x, y) => daysSince(b[y.id].sent) - daysSince(b[x.id].sent))
  const out = owed.reduce((s, j) => s + b[j.id].total - b[j.id].paid, 0)
  const fy = financialYear(), fs = ymd(fy.start), t = ymd(today())
  const income = data.payments.filter((p) => p.paid_on >= fs && p.paid_on <= t).reduce((s, p) => s + Number(p.amount), 0)
  const allExp = [...data.expenses.map((e) => ({ ...e, amount: Number(e.amount) })), ...recurringEntries(data.recurring)]
  const spent = allExp.filter((e) => e.spent_on >= fs && e.spent_on <= t).reduce((s, e) => s + e.amount, 0)
  const monthly = data.recurring.filter((c) => !c.end_date || c.end_date >= t).reduce((s, c) => s + Number(c.amount), 0)

  const ins = async (table, row, msg) => { const { error } = await supabase.from(table).insert(row); if (error) return notify(error.message); setDlg(null); notify(msg || 'Saved'); reload() }
  const del = async (table, id) => { const { error } = await supabase.from(table).delete().eq('id', id); if (error) return notify(error.message); reload() }

  async function importCsv(file) {
    const rows = parseCsv(await file.text())
    const recs = rows.map((r) => ({ paid_on: (r.date || '').slice(0, 10), client: r.client || null, invoice: r.invoice || null, method: r.method || null, amount: Number(String(r.amount || '').replace(/[^\d.-]/g, '')) }))
      .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.paid_on) && r.amount)
    if (!recs.length) return notify('No payments found. The file needs date, client, invoice, method and amount columns.')
    const { error } = await supabase.from('payments').upsert(recs, { onConflict: 'paid_on,invoice,amount,client', ignoreDuplicates: true })
    if (error) return notify(error.message)
    notify(`Imported ${recs.length} payments (duplicates skipped).`); reload()
  }

  return <>
    <h2>Money, financial year {fy.label}</h2>
    <div className="figs">
      {[['Income so far', R(income)], ['Expenses so far', R(spent)], ['Profit so far', R(income - spent)], ['Owed to you', R(out)], ['Monthly fixed costs', R(monthly)]].map(([l, v]) => <div className="box" key={l}><div className="muted">{l}</div><div className="big">{v}</div></div>)}
    </div>

    <div className="toolbar"><h2>Payment follow-ups</h2></div>
    <div className="box">{owed.length ? owed.map((j) => { const m = b[j.id], o = m.total - m.paid; return <Row key={j.id} title={j.client} sub={`${j.package || j.service} · invoice sent ${fmtDate(m.sent)}`}>
      <span className={'tag' + (lateCorporate(j, m) ? ' bad' : '')}>{R(o)} · {daysSince(m.sent)} days</span>
      <button onClick={() => setDlg({ kind: 'remind', j, o })}>Reminder email</button>
      <button onClick={() => setDlg({ kind: 'pay', j, o })}>Record payment</button></Row> }) : <p className="empty">Nobody owes you anything.</p>}</div>

    <div className="toolbar"><h2>Monthly costs</h2><button onClick={() => setDlg({ kind: 'rec' })}>Add a monthly cost</button></div>
    <div className="box">{data.recurring.map((c) => <Row key={c.id} title={c.name} sub={`${c.category} · since ${fmtDate(c.start_date)}${c.end_date ? ' until ' + fmtDate(c.end_date) : ''}`}><span className="tag">{R2(c.amount)} a month</span>
      {!c.end_date && <button onClick={async () => { const { error } = await supabase.from('recurring_costs').update({ end_date: t }).eq('id', c.id); if (error) notify(error.message); else reload() }}>Stop</button>}</Row>)}
      {!data.recurring.length && <p className="empty">No monthly costs yet.</p>}</div>

    <div className="toolbar"><h2>Expenses</h2><button className="pri" onClick={() => setDlg({ kind: 'exp' })}>Log an expense</button></div>
    <div className="box">{data.expenses.slice().reverse().slice(0, 30).map((e) => <Row key={e.id} title={`${R2(e.amount)} · ${e.category}`} sub={`${fmtDate(e.spent_on)}${e.note ? ' · ' + e.note : ''}${e.service && e.service !== 'General' ? ' · ' + e.service : ''}`}><button onClick={() => del('expenses', e.id)}>Delete</button></Row>)}
      {!data.expenses.length && <p className="empty">No expenses logged yet.</p>}</div>

    <div className="toolbar"><h2>Income from Pixieset</h2></div>
    <div className="box"><p className="muted">In Pixieset go to Payments, then Transactions, then Export. Upload the file here. Payments already imported are skipped.</p>
      <input type="file" accept=".csv,text/csv" aria-label="Pixieset export" onChange={(e) => e.target.files[0] && importCsv(e.target.files[0])} />
      <p className="muted small">{data.payments.length} payments on record, latest {data.payments.length ? fmtDate(data.payments[data.payments.length - 1].paid_on) : 'none'}.</p></div>

    <Modal open={Boolean(dlg)} onClose={() => setDlg(null)}>
      {dlg?.kind === 'remind' && <><h3>Reminder for {dlg.j.client}</h3><pre>{reminder(dlg.j, dlg.o)}</pre><div className="acts"><button onClick={() => setDlg(null)}>Close</button><CopyButton text={reminder(dlg.j, dlg.o)} label="Copy email" /></div></>}
      {dlg?.kind === 'pay' && <PayForm j={dlg.j} o={dlg.o} onCancel={() => setDlg(null)} onSave={(amount, date) => ins('payments', { job_id: dlg.j.id, paid_on: date, client: dlg.j.client, method: 'EFT', amount, invoice: 'job-' + dlg.j.id + '-' + Date.now() }, 'Payment saved')} />}
      {dlg?.kind === 'exp' && <ExpenseForm onCancel={() => setDlg(null)} onSave={(r) => ins('expenses', r, 'Expense saved')} />}
      {dlg?.kind === 'rec' && <RecurringForm onCancel={() => setDlg(null)} onSave={(r) => ins('recurring_costs', r, 'Monthly cost saved')} />}
    </Modal>
  </>
}

function PayForm({ j, o, onSave, onCancel }) {
  const [a, setA] = useState(String(o)), [d, setD] = useState(ymd(today()))
  return <form onSubmit={(e) => { e.preventDefault(); if (Number(a) > 0) onSave(Number(a), d) }}><h3>Payment from {j.client}</h3>
    <div className="two"><Field label="Amount received (R)"><input id="p-amt" type="number" step="0.01" inputMode="decimal" value={a} onChange={(e) => setA(e.target.value)} required /></Field>
      <Field label="Date paid"><input id="p-date" type="date" value={d} onChange={(e) => setD(e.target.value)} required /></Field></div>
    <div className="acts"><button type="button" onClick={onCancel}>Cancel</button><button className="pri">Save</button></div></form>
}

function ExpenseForm({ onSave, onCancel }) {
  const [f, setF] = useState({ spent_on: ymd(today()), amount: '', category: EXPENSE_CATEGORIES[0], service: 'General', note: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return <form onSubmit={(e) => { e.preventDefault(); onSave({ ...f, amount: Number(f.amount) }) }}><h3>Log an expense</h3>
    <div className="two"><Field label="Date"><input id="e-date" type="date" value={f.spent_on} onChange={set('spent_on')} required /></Field>
      <Field label="Amount (R)"><input id="e-amt" type="number" step="0.01" inputMode="decimal" value={f.amount} onChange={set('amount')} required /></Field></div>
    <div className="two"><Field label="Category"><select id="e-cat" value={f.category} onChange={set('category')}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
      <Field label="For which service"><select id="e-svc" value={f.service} onChange={set('service')}>{['General', ...SERVICES].map((c) => <option key={c}>{c}</option>)}</select></Field></div>
    <Field label="Note"><input id="e-note" value={f.note} onChange={set('note')} /></Field>
    <div className="acts"><button type="button" onClick={onCancel}>Cancel</button><button className="pri">Save</button></div></form>
}

function RecurringForm({ onSave, onCancel }) {
  const [f, setF] = useState({ name: '', amount: '', category: EXPENSE_CATEGORIES[0], start_date: ymd(today()) })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return <form onSubmit={(e) => { e.preventDefault(); onSave({ ...f, amount: Number(f.amount) }) }}><h3>Add a monthly cost</h3>
    <Field label="What is it"><input id="r-name" value={f.name} onChange={set('name')} required /></Field>
    <div className="two"><Field label="Per month (R)"><input id="r-amt" type="number" step="0.01" inputMode="decimal" value={f.amount} onChange={set('amount')} required /></Field>
      <Field label="Started"><input id="r-start" type="date" value={f.start_date} onChange={set('start_date')} required /></Field></div>
    <Field label="Category"><select id="r-cat" value={f.category} onChange={set('category')}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
    <div className="acts"><button type="button" onClick={onCancel}>Cancel</button><button className="pri">Save</button></div></form>
}
