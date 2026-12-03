const shanghaiDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' })

export const shanghaiToday = () => shanghaiDate.format(new Date())

export function shiftMonth(month: string, offset: number) {
  const date = new Date(`${month}-01T00:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + offset)
  return date.toISOString().slice(0, 7)
}

export function monthlyDueDate(month: string, day: number) {
  const end = new Date(`${month}-01T00:00:00Z`)
  end.setUTCMonth(end.getUTCMonth() + 1, 0)
  return `${month}-${String(Math.min(day, end.getUTCDate())).padStart(2, '0')}`
}

export function daysUntil(today: string, due: string) {
  return Math.round((Date.parse(due) - Date.parse(today)) / 86_400_000)
}

export interface PeriodicRule {
  id: string
  name: string
  kind: '收入' | '支出'
  category: string
  account: string
  amount: number
  day: number
  active: boolean
  iconSvg: string
  book?: string
  autoPost?: boolean
  startsOn?: string
  processedThrough?: string
}

interface ScheduleAccount {
  id: string
  name: string
  currency: string
  balance: number
  category?: string
}

interface PeriodRecord {
  id: string
  occurrence?: string
  date: string
}

export function runPeriodicRules<T extends ScheduleAccount>(
  rules: PeriodicRule[], records: PeriodRecord[], accounts: T[], book: string, today: string, skippedOccurrences: string[] = [],
) {
  const accountByName = new Map(accounts.map(account => [account.name, account]))
  const occurrences = new Set([...records.map(record => record.occurrence), ...skippedOccurrences])
  const posted: Array<{
    id: string; occurrence: string; date: string; book: string; account: string; name: string
    category: string; icon: string; remark: string; amount: number; currency: string; type: 0 | 1
    balanceEffects: Array<{ accountId: string; cents: number }>
  }> = []
  const balances = new Map<string, number>()
  const updated = rules.map(rule => {
    const account = accountByName.get(rule.account)
    if (!rule.active || !rule.autoPost || !rule.startsOn || !account) return rule
    const startMonth = rule.startsOn.slice(0, 7)
    const afterProcessed = rule.processedThrough ? shiftMonth(rule.processedThrough, 1) : startMonth
    const first = afterProcessed > startMonth ? afterProcessed : startMonth
    let processedThrough = rule.processedThrough
    for (let month = first; month <= today.slice(0, 7); month = shiftMonth(month, 1)) {
      const date = monthlyDueDate(month, rule.day)
      if (date > today) break
      if (date < rule.startsOn) continue
      const occurrence = `${rule.id}/${month}`
      if (!occurrences.has(occurrence)) {
        const type: 0 | 1 = rule.kind === '收入' ? 1 : 0
        const creditSign = account.category === '信用账户' ? -1 : 1
        const cents = Math.round(rule.amount * 100) * (type === 1 ? 1 : -1) * creditSign
        const balance = (Math.round((balances.get(account.id) ?? account.balance) * 100) + cents) / 100
        if (!Number.isFinite(balance) || Math.abs(balance) > 1e12 || cents === 0) break
        balances.set(account.id, balance)
        const record = {
          id: `auto-${globalThis.crypto.randomUUID()}`, occurrence, date,
          book: rule.book ?? book, account: account.name, name: rule.name,
          category: rule.category, icon: rule.iconSvg, remark: '周期账单自动入账',
          amount: Math.abs(cents) / 100, currency: account.currency, type,
          balanceEffects: [{ accountId: account.id, cents }],
        }
        posted.push(record)
        occurrences.add(occurrence)
      }
      processedThrough = month
    }
    return processedThrough === rule.processedThrough ? rule : { ...rule, processedThrough }
  })
  return {
    posted, rules: updated, changed: updated.some((rule, index) => rule !== rules[index]),
    accounts: accounts.map(account => balances.has(account.id) ? { ...account, balance: balances.get(account.id)! } : account),
  }
}
