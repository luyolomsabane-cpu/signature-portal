import { FY_START_MONTH } from './config.js'

export const pad = (n) => String(n).padStart(2, '0')
export const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
export const parse = (s) => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c) }
export const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d }
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
export const daysSince = (s) => Math.round((today() - parse(s)) / 864e5)
export const fmtDate = (s) => parse(s).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short' })
export const fmtLong = (d) => d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
export const R = (n) => 'R' + Math.round(Number(n) || 0).toLocaleString('en-ZA').replace(/[,\u00a0]/g, ' ')
export const R2 = (n) => 'R' + (Number(n) || 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[,\u00a0]/g, ' ')
export const isSaturday = (s) => Boolean(s) && parse(s).getDay() === 6

export function financialYear(d = today()) {
  const y = d.getMonth() + 1 >= FY_START_MONTH ? d.getFullYear() : d.getFullYear() - 1
  const start = new Date(y, FY_START_MONTH - 1, 1), end = new Date(y + 1, FY_START_MONTH - 1, 1)
  return { start, end, label: y + '/' + String(y + 1).slice(2) }
}

// Every month a recurring cost applies from its start date up to the given date.
export function recurringEntries(costs, upTo = today()) {
  const out = []
  for (const c of costs) {
    const s = parse(c.start_date), stop = c.end_date ? parse(c.end_date) : upTo
    for (let d = new Date(s); d <= stop && d <= upTo; d.setMonth(d.getMonth() + 1)) {
      out.push({ spent_on: ymd(d), amount: Number(c.amount), category: c.category, note: c.name + ' (monthly)' })
    }
  }
  return out
}

export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++ } else if (ch === '"') q = false; else cell += ch }
    else if (ch === '"') q = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += ch
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  const head = (rows.shift() || []).map((h) => h.trim().toLowerCase())
  return rows.filter((r) => r.some((c) => c.trim())).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])))
}

export const copyText = (t) => navigator.clipboard?.writeText(t)
