import { SATURDAY_LIMIT, CORPORATE_DAYS, CORPORATE_SERVICES } from '../config.js'
import { isSaturday, daysSince, parse, fmtDate, R, today } from '../util.js'

// Money per job: total, deposit, paid so far (sum of linked payments).
export function balances(data) {
  const paid = {}
  for (const p of data.payments) if (p.job_id) paid[p.job_id] = (paid[p.job_id] || 0) + Number(p.amount)
  const out = {}
  for (const m of data.money) out[m.job_id] = { total: Number(m.total), deposit: Number(m.deposit), sent: m.invoice_sent, paid: paid[m.job_id] || 0 }
  return out
}

export const owing = (j, b) => b && j.stage >= 1 && b.total > 0 && b.paid < b.total && b.sent
export const lateCorporate = (j, b) => CORPORATE_SERVICES.includes(j.service) && owing(j, b) && daysSince(b.sent) > CORPORATE_DAYS

export function saturdaysBooked(jobs, month, exceptId) {
  return new Set(jobs.filter((j) => j.stage >= 2 && isSaturday(j.shoot_date) && j.shoot_date.slice(0, 7) === month && j.id !== exceptId).map((j) => j.shoot_date)).size
}

export function alerts(data, owner) {
  const a = [], b = owner ? balances(data) : {}
  if (owner) for (const j of data.jobs) if (lateCorporate(j, b[j.id])) a.push(['bad', `${j.client} is ${daysSince(b[j.id].sent)} days unpaid`, `${R(b[j.id].total - b[j.id].paid)} outstanding on a corporate invoice. Send a reminder from Money.`])
  const months = [...new Set(data.jobs.filter((j) => isSaturday(j.shoot_date) && parse(j.shoot_date) >= today()).map((j) => j.shoot_date.slice(0, 7)))]
  for (const m of months) { const n = saturdaysBooked(data.jobs, m); if (n > SATURDAY_LIMIT) a.push(['', `${n} Saturdays booked in ${parse(m + '-01').toLocaleDateString('en-ZA', { month: 'long' })}`, `Your limit is ${SATURDAY_LIMIT}. Think twice before taking another.`]) }
  for (const j of data.jobs) if (j.stage === 1 && isSaturday(j.shoot_date) && saturdaysBooked(data.jobs, j.shoot_date.slice(0, 7)) >= SATURDAY_LIMIT) a.push(['', `${j.client} wants a Saturday in a full month`, `${fmtDate(j.shoot_date)} would go over your limit of ${SATURDAY_LIMIT} Saturdays.`])
  return a
}
