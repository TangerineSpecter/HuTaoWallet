import { currencyUnitCents, toAccountCents, transferCreditCents, type TransferExchange } from './walletMoney.js'

const shanghaiDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' })

export const shanghaiToday = () => shanghaiDate.format(new Date())

export function shiftMonth(month: string, offset: number) {
  const date = new Date(`${month}-01T00:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + offset)
  return date.toISOString().slice(0, 7)
}

export function shiftDays(dateStr: string, offset: number) {
  const date = new Date(`${dateStr}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}

export function monthlyDueDate(month: string, day: number) {
  const end = new Date(`${month}-01T00:00:00Z`)
  end.setUTCMonth(end.getUTCMonth() + 1, 0)
  return `${month}-${String(Math.min(day, end.getUTCDate())).padStart(2, '0')}`
}

export function daysUntil(today: string, due: string) {
  return Math.round((Date.parse(due) - Date.parse(today)) / 86_400_000)
}

/** ISO weekday: 1 = 周一 ... 7 = 周日 */
export function isoWeekday(dateStr: string) {
  const day = new Date(`${dateStr}T00:00:00Z`).getUTCDay()
  return day === 0 ? 7 : day
}

export type PeriodicFrequency = 'monthly' | 'weekly' | 'quarterly' | 'yearly'

export interface PeriodicRule {
  id: string
  name: string
  kind: '收入' | '支出' | '转账'
  category: string
  account: string
  toAccount?: string
  amount: number
  day: number
  frequency?: PeriodicFrequency
  weekday?: number
  monthOfYear?: number
  active: boolean
  iconSvg: string
  book?: string
  autoPost?: boolean
  startsOn?: string
  processedThrough?: string
}

export interface ScheduleAccount {
  id: string
  name: string
  currency: string
  balance: number
  category?: string
  isDebt?: boolean
}

interface PeriodRecord {
  id: string
  occurrence?: string
  date: string
}

const WEEKDAY_NAMES = ['一', '二', '三', '四', '五', '六', '日']

export function ruleFrequency(rule: PeriodicRule): PeriodicFrequency {
  return rule.frequency ?? 'monthly'
}

export function formatRuleSchedule(rule: PeriodicRule) {
  const freq = ruleFrequency(rule)
  if (freq === 'weekly') {
    const wd = Math.min(7, Math.max(1, rule.weekday ?? 1))
    return `每周${WEEKDAY_NAMES[wd - 1]}`
  }
  if (freq === 'quarterly') {
    const mOffset = Math.min(3, Math.max(1, rule.monthOfYear ?? 1))
    return `每季第 ${mOffset} 月 ${rule.day} 日`
  }
  if (freq === 'yearly') {
    const month = Math.min(12, Math.max(1, rule.monthOfYear ?? 1))
    return `每年 ${month} 月 ${rule.day} 日`
  }
  return `每月 ${rule.day} 日`
}

export function monthlyEquivalentAmount(rule: PeriodicRule) {
  const freq = ruleFrequency(rule)
  if (freq === 'weekly') return (rule.amount * 52) / 12
  if (freq === 'quarterly') return rule.amount / 3
  if (freq === 'yearly') return rule.amount / 12
  return rule.amount
}

function processedEndDate(marker: string | undefined): string | undefined {
  if (!marker) return undefined
  if (/^\d{4}-\d{2}-\d{2}$/.test(marker)) return marker
  if (/^\d{4}-\d{2}$/.test(marker)) return monthlyDueDate(marker, 31)
  const qMatch = /^(\d{4})-Q([1-4])$/.exec(marker)
  if (qMatch) {
    const endMonth = String(Number(qMatch[2]) * 3).padStart(2, '0')
    return monthlyDueDate(`${qMatch[1]}-${endMonth}`, 31)
  }
  if (/^\d{4}$/.test(marker)) return `${marker}-12-31`
  return undefined
}

export function listDueOccurrences(
  rule: PeriodicRule,
  fromDate: string,
  throughDate: string,
  maxItems = 500,
): Array<{ period: string; due: string }> {
  if (fromDate > throughDate) return []
  const freq = ruleFrequency(rule)
  const items: Array<{ period: string; due: string }> = []

  if (freq === 'weekly') {
    const targetWd = Math.min(7, Math.max(1, rule.weekday ?? 1))
    const startWd = isoWeekday(fromDate)
    const offset = (targetWd - startWd + 7) % 7
    let cur = shiftDays(fromDate, offset)
    while (cur <= throughDate && items.length < maxItems) {
      items.push({ period: cur, due: cur })
      cur = shiftDays(cur, 7)
    }
    return items
  }

  if (freq === 'quarterly') {
    const offset = Math.min(3, Math.max(1, rule.monthOfYear ?? 1))
    const startYear = Number(fromDate.slice(0, 4))
    const endYear = Number(throughDate.slice(0, 4))
    for (let year = startYear; year <= endYear && items.length < maxItems; year++) {
      for (let q = 1; q <= 4; q++) {
        const m = (q - 1) * 3 + offset
        const ym = `${year}-${String(m).padStart(2, '0')}`
        const due = monthlyDueDate(ym, rule.day)
        if (due >= fromDate && due <= throughDate) {
          items.push({ period: `${year}-Q${q}`, due })
        }
      }
    }
    return items
  }

  if (freq === 'yearly') {
    const month = Math.min(12, Math.max(1, rule.monthOfYear ?? 1))
    const startYear = Number(fromDate.slice(0, 4))
    const endYear = Number(throughDate.slice(0, 4))
    for (let year = startYear; year <= endYear && items.length < maxItems; year++) {
      const ym = `${year}-${String(month).padStart(2, '0')}`
      const due = monthlyDueDate(ym, rule.day)
      if (due >= fromDate && due <= throughDate) {
        items.push({ period: String(year), due })
      }
    }
    return items
  }

  // monthly (default)
  const startMonth = fromDate.slice(0, 7)
  const endMonth = throughDate.slice(0, 7)
  for (let month = startMonth; month <= endMonth && items.length < maxItems; month = shiftMonth(month, 1)) {
    const due = monthlyDueDate(month, rule.day)
    if (due >= fromDate && due <= throughDate) {
      items.push({ period: month, due })
    }
  }
  return items
}

export function currentPeriodForRule(rule: PeriodicRule, today: string): { period: string; due: string } {
  const freq = ruleFrequency(rule)
  const year = Number(today.slice(0, 4))
  const monthNum = Number(today.slice(5, 7))
  if (freq === 'weekly') {
    const targetWd = Math.min(7, Math.max(1, rule.weekday ?? 1))
    const todayWd = isoWeekday(today)
    const due = shiftDays(today, targetWd - todayWd)
    return { period: due, due }
  }
  if (freq === 'quarterly') {
    const q = Math.floor((monthNum - 1) / 3) + 1
    const offset = Math.min(3, Math.max(1, rule.monthOfYear ?? 1))
    const m = (q - 1) * 3 + offset
    const ym = `${year}-${String(m).padStart(2, '0')}`
    return { period: `${year}-Q${q}`, due: monthlyDueDate(ym, rule.day) }
  }
  if (freq === 'yearly') {
    const m = Math.min(12, Math.max(1, rule.monthOfYear ?? 1))
    const ym = `${year}-${String(m).padStart(2, '0')}`
    return { period: String(year), due: monthlyDueDate(ym, rule.day) }
  }
  const ym = today.slice(0, 7)
  return { period: ym, due: monthlyDueDate(ym, rule.day) }
}

export function nextDueOccurrence(rule: PeriodicRule, fromDate: string): { period: string; due: string } {
  const horizon = `${Number(fromDate.slice(0, 4)) + 2}-12-31`
  const list = listDueOccurrences(rule, fromDate, horizon, 1)
  if (list.length) return list[0]
  return currentPeriodForRule(rule, fromDate)
}

export function occurrenceKeyForDate(rule: PeriodicRule, date: string): string {
  return currentPeriodForRule(rule, date).period
}

function accountIsDebt(account: ScheduleAccount, debtIds?: Set<string>) {
  if (debtIds) return debtIds.has(account.id)
  if (account.isDebt !== undefined) return account.isDebt
  return account.category === '信用账户'
}

export function runPeriodicRules<T extends ScheduleAccount>(
  rules: PeriodicRule[],
  records: PeriodRecord[],
  accounts: T[],
  book: string,
  today: string,
  skippedOccurrences: string[] = [],
  options?: {
    debtIds?: Set<string>
    rateLookup?: (fromCurrency: string, toCurrency: string) => number
  },
) {
  const accountByName = new Map(accounts.map(account => [account.name, account]))
  const occurrences = new Set([...records.map(record => record.occurrence), ...skippedOccurrences])
  const posted: Array<{
    id: string; occurrence: string; date: string; book: string; account: string; toAccount?: string; name: string
    category: string; icon: string; remark: string; amount: number; currency: string; type: 0 | 1 | 2
    transferExchange?: TransferExchange
    balanceEffects: Array<{ accountId: string; cents: number }>
  }> = []
  const balances = new Map<string, number>()

  const updated = rules.map(rule => {
    const account = accountByName.get(rule.account)
    if (!rule.active || !rule.autoPost || !rule.startsOn || !account) return rule
    const targetAccount = rule.kind === '转账' && rule.toAccount ? accountByName.get(rule.toAccount) : undefined
    if (rule.kind === '转账' && (!targetAccount || targetAccount.id === account.id)) return rule

    const prevEnd = processedEndDate(rule.processedThrough)
    const afterPrev = prevEnd ? shiftDays(prevEnd, 1) : rule.startsOn
    const fromDate = afterPrev > rule.startsOn ? afterPrev : rule.startsOn
    const dueList = listDueOccurrences(rule, fromDate, today)
    if (!dueList.length) return rule

    let processedThrough = rule.processedThrough
    for (const { period, due } of dueList) {
      const occurrence = `${rule.id}/${period}`
      if (!occurrences.has(occurrence)) {
        const unit = currencyUnitCents(account.currency)
        const rawCents = Math.round(toAccountCents(rule.amount) / unit) * unit
        if (!Number.isSafeInteger(rawCents) || rawCents <= 0 || rawCents > 1e14) break

        if (rule.kind === '转账' && targetAccount) {
          const sourceDebt = accountIsDebt(account, options?.debtIds)
          const targetDebt = accountIsDebt(targetAccount, options?.debtIds)
          let creditCents = rawCents
          let transferExchange: TransferExchange | undefined
          if (account.currency !== targetAccount.currency) {
            const rate = options?.rateLookup?.(account.currency, targetAccount.currency) ?? NaN
            if (!Number.isFinite(rate) || rate <= 0) break
            transferExchange = {
              fromCurrency: account.currency,
              toCurrency: targetAccount.currency,
              rate,
              settlementUnit: 'currency',
            }
            creditCents = transferCreditCents(rawCents / 100, transferExchange)
            if (!Number.isSafeInteger(creditCents) || creditCents <= 0 || creditCents > 1e14) break
          }
          const srcDelta = rawCents * (sourceDebt ? 1 : -1)
          const dstDelta = creditCents * (targetDebt ? -1 : 1)
          const srcBal = (toAccountCents(balances.get(account.id) ?? account.balance) + srcDelta) / 100
          const dstBal = (toAccountCents(balances.get(targetAccount.id) ?? targetAccount.balance) + dstDelta) / 100
          if (!Number.isFinite(srcBal) || Math.abs(srcBal) > 1e12 || !Number.isFinite(dstBal) || Math.abs(dstBal) > 1e12) break
          balances.set(account.id, srcBal)
          balances.set(targetAccount.id, dstBal)
          posted.push({
            id: `auto-${globalThis.crypto.randomUUID()}`,
            occurrence,
            date: due,
            book: rule.book ?? book,
            account: account.name,
            toAccount: targetAccount.name,
            name: rule.name,
            category: rule.category || '转账',
            icon: rule.iconSvg,
            remark: '周期转账自动入账',
            amount: rawCents / 100,
            currency: account.currency,
            type: 2,
            ...(transferExchange ? { transferExchange } : {}),
            balanceEffects: [
              { accountId: account.id, cents: srcDelta },
              { accountId: targetAccount.id, cents: dstDelta },
            ],
          })
          occurrences.add(occurrence)
        } else {
          const type: 0 | 1 = rule.kind === '收入' ? 1 : 0
          const debtSign = accountIsDebt(account, options?.debtIds) ? -1 : 1
          const cents = rawCents * (type === 1 ? 1 : -1) * debtSign
          const balance = (toAccountCents(balances.get(account.id) ?? account.balance) + cents) / 100
          if (!Number.isFinite(balance) || Math.abs(balance) > 1e12 || cents === 0) break
          balances.set(account.id, balance)
          posted.push({
            id: `auto-${globalThis.crypto.randomUUID()}`,
            occurrence,
            date: due,
            book: rule.book ?? book,
            account: account.name,
            name: rule.name,
            category: rule.category,
            icon: rule.iconSvg,
            remark: '周期账单自动入账',
            amount: rawCents / 100,
            currency: account.currency,
            type,
            balanceEffects: [{ accountId: account.id, cents }],
          })
          occurrences.add(occurrence)
        }
      }
      processedThrough = ruleFrequency(rule) === 'monthly' ? period : due
    }
    return processedThrough === rule.processedThrough ? rule : { ...rule, processedThrough }
  })

  return {
    posted,
    rules: updated,
    changed: updated.some((rule, index) => rule !== rules[index]),
    accounts: accounts.map(account => balances.has(account.id) ? { ...account, balance: balances.get(account.id)! } : account),
  }
}
