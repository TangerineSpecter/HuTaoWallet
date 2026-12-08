import type Database from 'better-sqlite3'
import type { FastifyInstance } from 'fastify'
import { registerWalletArchives, type WalletArchivesOptions } from './walletArchives.js'
import { backupRestoreSchema, patchSchema, resetSchema, resourceSchemas } from './walletSchemas.js'

import { runPeriodicRules, shanghaiToday, type PeriodicRule } from './walletSchedule.js'
import { toAccountCents, transferCreditCents, type TransferExchange } from './walletMoney.js'

const prefix = '/api/v1'
const defaultBook = '默认账本'
type Resource = keyof typeof resourceSchemas
type Resources = Record<Resource, unknown>

function defaults(): Resources {
  return {
    books: [{ id: 'book-default', name: defaultBook, description: '', currency: 'CNY' }],
    categories: {},
    tags: [],
    records: [],
    accounts: { assets: [], debts: [] },
    reminders: [],
    'periodic-rules': [],
    budgets: { monthly: 0, categories: {}, rollover: false, byBook: {} },
    templates: [],
    settings: {
      currentBook: defaultBook, baseCurrency: 'CNY', weekStart: '周一',
      billReminder: true, budgetReminder: true,
    },
    'rate-overrides': {},
  }
}

interface OldAccount { id: number; name: string; type: string; opening_balance_cents: number }
interface OldCategory { id: number; name: string; kind: string }
interface OldRecord {
  id: number; booked_on: string; kind: string; amount_cents: number
  from_account_id: number | null; to_account_id: number | null; category_id: number | null
  note: string | null
}

function limitedName(value: string) {
  return Array.from(value).slice(0, 200).join('')
}

function uniqueLegacyName(value: string, fallback: string, taken: Set<string>) {
  const characters = Array.from(value.trim() || fallback)
  let name = limitedName(characters.join(''))
  for (let index = 2; taken.has(name); index++) {
    const suffix = ` (${index})`
    name = characters.slice(0, 200 - suffix.length).join('') + suffix
  }
  taken.add(name)
  return name
}

function migrateLegacy(sqlite: Database.Database, save: (key: string, value: unknown) => void) {
  const accounts = sqlite.prepare<[], OldAccount>('SELECT * FROM accounts ORDER BY id').all()
  const categories = sqlite.prepare<[], OldCategory>('SELECT * FROM categories ORDER BY id').all()
  const records = sqlite.prepare<[], OldRecord>('SELECT * FROM transactions ORDER BY booked_on DESC, id DESC').all()
  if (accounts.length + categories.length + records.length === 0) return

  const names = new Map<number, string>()
  const usedNames = new Set<string>()
  for (const account of accounts) {
    names.set(account.id, uniqueLegacyName(account.name, '账户', usedNames))
  }

  const creditIds = new Set(accounts.filter(account => account.type === 'credit_card').map(account => account.id))
  const balances = new Map(accounts.map(account => [account.id, account.opening_balance_cents]))
  const categoryNames = new Map<number, string>()
  const usedCategoryNames = { income: new Set<string>(), expense: new Set<string>() }
  for (const category of categories) {
    const taken = category.kind === 'income' ? usedCategoryNames.income : usedCategoryNames.expense
    categoryNames.set(category.id, uniqueLegacyName(category.name, '其他', taken))
  }
  const imported = records.map(record => {
    const { kind, from_account_id: from, to_account_id: to, amount_cents: cents, category_id: categoryId } = record
    if (from !== null) balances.set(from, balances.get(from)! - cents)
    if (to !== null) balances.set(to, balances.get(to)! + cents)
    const type = kind === 'expense' ? 0 : kind === 'income' ? 1 : to !== null && creditIds.has(to) ? 3 : 2
    const category = categoryId !== null ? categoryNames.get(categoryId)! : type === 3 ? '还款' : '转账'
    return {
      id: `legacy-tx-${record.id}`, book: defaultBook, date: record.booked_on,
      category, name: limitedName(record.note?.trim() || category), remark: record.note || '',
      account: names.get((type === 1 ? to : from)!)!,
      ...(type === 2 ? { toAccount: names.get(to!)! } : {}),
      ...(type === 3 ? { debtAccount: names.get(to!)! } : {}),
      amount: cents / 100, currency: 'CNY', type, icon: '#icon-duizhangdan',
    }
  })
  const accountMeta = (account: OldAccount) => ({
    id: `legacy-acc-${account.id}`, name: names.get(account.id)!,
    remark: '', path: '#icon-chongqianbao', currency: 'CNY',
  })

  if (accounts.length) {
    save('accounts', {
      assets: accounts.filter(account => !creditIds.has(account.id)).map(account => ({
        ...accountMeta(account), balance: balances.get(account.id)! / 100, category: '资金账户',
        type: account.type === 'bank' ? '储蓄卡' : '电子钱包',
      })),
      debts: accounts.filter(account => creditIds.has(account.id)).map(account => ({
        ...accountMeta(account), balance: -balances.get(account.id)! / 100, category: '信用账户',
      })),
    })
  }
  if (categories.length) {
    const importedCategories = categories.map(category => ({
      name: categoryNames.get(category.id)!, icon: '#icon-duizhangdan',
      type: category.kind === 'income' ? 1 : 0, subCategories: [],
    }))
    save('categories', { [defaultBook]: importedCategories })
  }
  if (records.length) save('records', imported)
}

interface Named { id: string; name: string }
interface WalletAccount extends Named {
  currency: string
  category?: string
  type?: string
  creditLimit?: number
  repayDay?: number
  billing?: {
    statements: Array<{ closedOn: string; dueOn: string }>
    installments: Array<{ id: string }>
  }
}
interface RecordLink {
  id: string; book: string; account: string; type: number; tags?: string[]
  toAccount?: string; debtAccount?: string; originalAmount?: number; originalCurrency?: string; exchangeRate?: number
  amount: number; currency: string
  transferExchange?: TransferExchange
  balanceAdjustment?: 'balance-only' | 'cash-flow'
  reimbursable?: boolean
  reimbursementOf?: string
  refundOf?: string
  settledSourceAmount?: number
  occurrence?: string; balanceEffects?: Array<{ accountId: string; cents: number }>
}
interface TemplateLink { id: string; book?: string }
interface BudgetConfig {
  monthly: number
  categories: Record<string, number>
  rollover?: boolean
  byBook?: Record<string, { monthly: number; categories: Record<string, number>; rollover?: boolean }>
}

interface RecordChanges {
  upsert?: Array<RecordLink & { date: string }>
  remove?: string[]
}

function applyRecordChanges(records: Array<RecordLink & { date: string }>, changes: RecordChanges) {
  const upsert = changes.upsert ?? []
  const remove = changes.remove ?? []
  const affected = new Set([...upsert.map(record => record.id), ...remove])
  if (affected.size !== upsert.length + remove.length) return
  const previousIds = new Set(records.map(record => record.id))
  const replacements = new Map(upsert.map(record => [record.id, record]))
  const removed = new Set(remove)
  const existing = records.filter(record => !removed.has(record.id))
    .map(record => replacements.get(record.id) ?? record)
  return [...upsert.filter(record => !previousIds.has(record.id)), ...existing]
    .sort((left, right) => right.date.localeCompare(left.date))
}

function validateLinks(resources: Resources) {
  const books = resources.books as Named[]
  const tags = resources.tags as Named[]
  const { assets, debts } = resources.accounts as { assets: WalletAccount[]; debts: WalletAccount[] }
  const records = resources.records as RecordLink[]
  const templates = (resources.templates ?? []) as TemplateLink[]
  const budgets = resources.budgets as BudgetConfig
  for (const collection of [books, tags, [...assets, ...debts]]) {
    if (new Set(collection.map(item => item.id)).size !== collection.length ||
        new Set(collection.map(item => item.name)).size !== collection.length) {
      return '名称或 ID 已存在'
    }
  }
  if (new Set(templates.map(item => item.id)).size !== templates.length) return '模板 ID 已存在'
  const receivableTypes = new Set(['借出', '押金', '代垫', '应收款'])
  const standardAssetTypes = new Set(['电子钱包', '储蓄卡', '充值账户', '理财账户'])
  for (const asset of assets) {
    if (asset.category === '应收应付') {
      if (!asset.type || !receivableTypes.has(asset.type)) return '应收账户类型无效'
    } else if (asset.type && !standardAssetTypes.has(asset.type)) {
      return '资产账户类型无效'
    }
  }
  for (const debt of debts) {
    if (debt.category === '应收应付') {
      if (debt.billing || debt.creditLimit !== undefined || debt.repayDay !== undefined) {
        return '应付往来账户不能配置信用卡账单、还款日或授信额度'
      }
      if (debt.type && debt.type !== '借入' && debt.type !== '应付款') return '应付账户类型无效'
      continue
    }
    const billing = debt.billing
    if (!billing) continue
    if (new Set(billing.statements.map(item => item.closedOn)).size !== billing.statements.length ||
        billing.statements.some(item => item.dueOn <= item.closedOn)) return '信用卡账单日期无效或重复'
    if (new Set(billing.installments.map(item => item.id)).size !== billing.installments.length) return '分期计划 ID 重复'
  }
  if (new Set(records.map(record => record.id)).size !== records.length) return '记录 ID 已存在'
  const occurrences = records.flatMap(record => record.occurrence ? [record.occurrence] : [])
  if (new Set(occurrences).size !== occurrences.length) return '本期周期账单已入账'
  const rules = resources['periodic-rules'] as PeriodicRule[]
  if (new Set(rules.map(rule => rule.id)).size !== rules.length) return '周期规则 ID 已存在'
  const accountIds = new Set([...assets, ...debts].map(account => account.id))
  const accountByName = new Map([...assets, ...debts].map(account => [account.name, account]))
  const bookNames = new Set(books.map(book => book.name))
  const tagNames = new Set(tags.map(tag => tag.name))
  const assetNames = new Set(assets.map(account => account.name))
  const debtNames = new Set(debts.map(account => account.name))
  const currentBook = (resources.settings as { currentBook: string }).currentBook
  if (!bookNames.has(currentBook)) return '当前账本不存在'
  if (Object.keys(resources.categories as object).some(book => !bookNames.has(book))) return '分类所在账本不存在'
  if (budgets?.byBook && Object.keys(budgets.byBook).some(book => !bookNames.has(book))) return '预算所在账本不存在'
  if (templates.some(tpl => tpl.book && !bookNames.has(tpl.book))) return '模板所在账本不存在'
  for (const rule of rules) {
    if (rule.book && !bookNames.has(rule.book)) return '周期规则所在账本不存在'
    if (rule.kind === '转账' && (!rule.toAccount || rule.toAccount === rule.account ||
        (!assetNames.has(rule.toAccount) && !debtNames.has(rule.toAccount)))) {
      return '周期转账规则缺少有效的转入账户'
    }
    if (rule.frequency === 'weekly' && (!rule.weekday || rule.weekday < 1 || rule.weekday > 7)) {
      return '每周周期规则需要有效的星期设置'
    }
    if (rule.frequency === 'quarterly' && rule.monthOfYear !== undefined && (rule.monthOfYear < 1 || rule.monthOfYear > 3)) {
      return '每季周期规则的季度月份偏移必须在 1 到 3 之间'
    }
    if (rule.frequency === 'yearly' && (!rule.monthOfYear || rule.monthOfYear < 1 || rule.monthOfYear > 12)) {
      return '每年周期规则需要有效的月份设置'
    }
    if (rule.autoPost && (!rule.startsOn || !rule.book || (!assetNames.has(rule.account) && !debtNames.has(rule.account)))) {
      return '自动入账规则缺少有效账本、账户或开始日期'
    }
  }
  for (const record of records) {
    if (record.balanceEffects && (record.balanceEffects.some(effect => !accountIds.has(effect.accountId)) ||
      new Set(record.balanceEffects.map(effect => effect.accountId)).size !== record.balanceEffects.length)) return '余额变动关联账户无效'
    if (!bookNames.has(record.book)) return '记录所在账本不存在'
    if (!assetNames.has(record.account) && !debtNames.has(record.account)) return '记录账户不存在'
    if (record.tags?.some(tag => !tagNames.has(tag))) return '记录标签不存在'
    if (record.reimbursable && record.type !== 0) return '仅支出记录可标记为待报销'
    if (record.reimbursementOf && record.refundOf) return '同一条记录不能同时关联报销和退款'
    if ((record.reimbursementOf || record.refundOf) && record.type !== 1) return '仅收入记录可关联报销或退款来源'
    if (record.reimbursementOf === record.id || record.refundOf === record.id) return '记录不能关联自身'
    if (record.settledSourceAmount !== undefined && !record.reimbursementOf && !record.refundOf) return '折抵源金额仅用于报销或退款记录'
    if (Boolean(record.originalAmount) !== Boolean(record.originalCurrency)) return '原币种和金额应同时提供'
    if (record.exchangeRate !== undefined && (!record.originalCurrency || record.originalCurrency === record.currency)) return '入账汇率需要两个不同的币种'
    if (record.balanceAdjustment) {
      const effect = record.balanceEffects?.[0]
      const direction = (record.type === 1 ? 1 : -1) * (debtNames.has(record.account) ? -1 : 1)
      if (record.type > 1 || record.toAccount || record.debtAccount || record.occurrence ||
          record.balanceEffects?.length !== 1 || !effect || effect.accountId !== accountByName.get(record.account)?.id ||
          !record.originalAmount || effect.cents !== direction * Math.round(record.originalAmount * 100) ||
          effect.cents === 0) return '余额校准记录的账户或差额无效'
    }
    if (record.type === 2 && (!record.toAccount || record.account === record.toAccount ||
      (!assetNames.has(record.toAccount) && !debtNames.has(record.toAccount)))) return '转入账户无效'
    if (record.type === 3 && (!record.debtAccount || record.account === record.debtAccount ||
      !debtNames.has(record.debtAccount))) return '还款账户无效'
    if (record.balanceEffects) {
      const counterpart = record.type === 2 ? record.toAccount : record.type === 3 ? record.debtAccount : undefined
      const expected = [accountByName.get(record.account)?.id, ...(counterpart ? [accountByName.get(counterpart)?.id] : [])]
      if (record.balanceEffects.length !== expected.length ||
        record.balanceEffects.some(effect => !expected.includes(effect.accountId))) return '余额变动必须对应流水中的账户'
    }
    if (record.transferExchange) {
      const { fromCurrency, toCurrency } = record.transferExchange
      const source = accountByName.get(record.account)
      const target = record.toAccount ? accountByName.get(record.toAccount) : undefined
      const sent = toAccountCents(record.amount)
      const received = transferCreditCents(record.amount, record.transferExchange)
      if (record.type !== 2 || record.currency !== fromCurrency || source?.currency !== fromCurrency ||
          target?.currency !== toCurrency || fromCurrency === toCurrency || sent / 100 !== record.amount ||
          !Number.isSafeInteger(received) || received <= 0 || received > 1e14 ||
          record.balanceEffects?.find(effect => effect.accountId === source.id)?.cents !== sent * (debtNames.has(source.name) ? 1 : -1) ||
          record.balanceEffects?.find(effect => effect.accountId === target.id)?.cents !== received * (debtNames.has(target.name) ? -1 : 1)) {
        return '跨币种转账的汇率或扣款到账金额无效'
      }
    }
  }
}

function preservesAccountCurrencies(current: Resources, nextAccounts: unknown) {
  const previous = current.accounts as { assets: WalletAccount[]; debts: WalletAccount[] }
  const next = nextAccounts as typeof previous
  const previouslyUsed = new Set((current.records as RecordLink[]).flatMap(record =>
    [record.account, record.toAccount, record.debtAccount]))
  const nextById = new Map([...next.assets, ...next.debts].map(account => [account.id, account]))
  return [...previous.assets, ...previous.debts].every(account => {
    const updated = nextById.get(account.id)
    return !updated || updated.currency === account.currency || !previouslyUsed.has(account.name)
  })
}

export function registerWalletRoutes(
  app: FastifyInstance,
  sqlite: Database.Database,
  onReset: () => void,
  databasePath: string,
  archiveOptions?: WalletArchivesOptions,
) {
  const store = sqlite.prepare<[string, string]>(`
    INSERT INTO wallet_resources (name, value) VALUES (?, ?)
    ON CONFLICT(name) DO UPDATE SET value = excluded.value
  `)
  const save = (name: string, value: unknown) => store.run(name, JSON.stringify(value))
  const getVersion = sqlite.prepare<[], { revision: number }>('SELECT revision FROM wallet_version WHERE id = 1')
  const advanceVersion = sqlite.prepare('UPDATE wallet_version SET revision = revision + 1 WHERE id = 1')
  const loadResources = sqlite.prepare<[], { name: Resource; value: string }>('SELECT name, value FROM wallet_resources')

  sqlite.transaction(() => {
    if (getVersion.get()) return
    migrateLegacy(sqlite, save)
    sqlite.prepare('INSERT INTO wallet_version (id, revision) VALUES (1, 0)').run()
  }).immediate()

  const read = sqlite.transaction(() => ({
    revision: getVersion.get()!.revision,
    resources: Object.assign(defaults(), Object.fromEntries(loadResources.all().map(row => [row.name, JSON.parse(row.value)]))),
  }))

  const update = sqlite.transaction((revision: number, changes: Partial<Resources>, recordChanges?: RecordChanges, verifyCurrencyHistory = false) => {
    const current = read()
    if (current.revision !== revision) return { conflict: true } as const
    if (verifyCurrencyHistory && changes.accounts && !preservesAccountCurrencies(current.resources, changes.accounts)) {
      return { message: '已有流水的账户不能直接更换币种' }
    }
    if (recordChanges) {
      if (changes.records) return { message: '请使用一种方式提交记录变更' }
      const records = applyRecordChanges(current.resources.records as Array<RecordLink & { date: string }>, recordChanges)
      if (!records) return { message: '同一记录 ID 不能重复提交' }
      changes = { ...changes, records }
    }
    const message = validateLinks({ ...current.resources, ...changes })
    if (message) return { message }
    for (const [name, value] of Object.entries(changes)) save(name, value)
    advanceVersion.run()
    return { revision: revision + 1 }
  })

  const reset = sqlite.transaction((revision: number, clearBackups: boolean) => {
    if (getVersion.get()!.revision !== revision) return false
    sqlite.exec(`
      DELETE FROM wallet_resources;
      DELETE FROM transactions;
      DELETE FROM categories;
      DELETE FROM accounts;
      DELETE FROM exchange_rates;
    `)
    advanceVersion.run()
    if (clearBackups) archives.clearLocalBackups()
    return true
  })

  const loadMarketRates = sqlite.prepare<[], { code: string; rate_to_cny: string }>('SELECT code, rate_to_cny FROM exchange_rates')
  const postDue = sqlite.transaction(() => {
    const current = read()
    const resources = current.resources
    const rules = resources['periodic-rules'] as PeriodicRule[]
    if (!rules.some(rule => rule.active && rule.autoPost)) return
    type Accounts = Parameters<typeof runPeriodicRules>[2]
    const { assets, debts } = resources.accounts as { assets: Accounts; debts: Accounts }
    const records = resources.records as Parameters<typeof runPeriodicRules>[1]
    const settings = resources.settings as { currentBook: string; skippedOccurrences?: string[] }
    const overrides = (resources['rate-overrides'] ?? {}) as Record<string, { rateToCny: number }>
    const rates = new Map<string, number>([['CNY', 1]])
    for (const row of loadMarketRates.all()) {
      const value = Number(row.rate_to_cny)
      if (Number.isFinite(value) && value > 0) rates.set(row.code, value)
    }
    for (const [code, item] of Object.entries(overrides)) {
      if (Number.isFinite(item?.rateToCny) && item.rateToCny > 0) rates.set(code, item.rateToCny)
    }
    const rateLookup = (from: string, to: string) => {
      if (from === to) return 1
      const fromRate = rates.get(from)
      const toRate = rates.get(to)
      return fromRate && toRate ? fromRate / toRate : NaN
    }
    const debtIds = new Set(debts.map(item => item.id))
    const result = runPeriodicRules(
      rules,
      records,
      [...assets, ...debts],
      settings.currentBook,
      shanghaiToday(),
      settings.skippedOccurrences,
      { debtIds, rateLookup },
    )
    if (!result.changed) return false
    save('periodic-rules', result.rules)
    if (result.posted.length) {
      save('records', [...result.posted, ...records].sort((left, right) => right.date.localeCompare(left.date)))
      save('accounts', { assets: result.accounts.slice(0, assets.length), debts: result.accounts.slice(assets.length) })
    }
    advanceVersion.run()
    return true
  })
  function tick() {
    try {
      if (postDue.immediate()) archives.notifyDataChanged()
    } catch (error) {
      app.log.error({ err: error }, '周期账单自动入账失败')
    }
  }
  let schedule: NodeJS.Timeout | undefined
  app.addHook('onReady', async () => {
    tick()
    schedule = setInterval(tick, 60_000).unref()
  })
  app.addHook('preClose', async () => clearInterval(schedule))

  const archives = registerWalletArchives(app, databasePath, read, archiveOptions)

  app.get(`${prefix}/wallet`, async (request, reply) => {
    const etag = `"wallet-${getVersion.get()!.revision}"`
    reply.header('Cache-Control', 'no-store').header('ETag', etag)
    if (request.headers['if-none-match'] === etag) return reply.code(304).send()
    return read()
  })
  for (const name of Object.keys(resourceSchemas) as Resource[]) {
    app.get(`${prefix}/${name}`, async (_request, reply) => {
      const { resources, revision } = read()
      return reply.header('Cache-Control', 'no-store').send({ revision, data: resources[name] })
    })
  }
  app.patch<{ Body: { revision: number; changes?: Partial<Resources>; recordChanges?: RecordChanges } }>(
    `${prefix}/wallet`, { schema: { body: patchSchema } },
    async ({ body }, reply) => {
      const result = update.immediate(body.revision, body.changes ?? {}, body.recordChanges, true)
      if (result.conflict) return reply.code(409).send({ message: '数据已更新，请载入最新数据后再修改' })
      if (result.message) return reply.code(422).send({ message: result.message })
      archives.notifyDataChanged()
      return result
    },
  )
  app.post<{ Body: { revision: number; version: 1; resources: Partial<Resources> & Omit<Resources, 'templates'> } }>(
    `${prefix}/wallet/restore`, { bodyLimit: 32 * 1024 * 1024, schema: { body: backupRestoreSchema } },
    async ({ body }, reply) => archives.serialize(async () => {
      const current = read()
      if (current.revision !== body.revision) return reply.code(409).send({ message: '账本已更新，请载入最新数据后再恢复' })
      const normalized: Resources = { ...defaults(), ...body.resources, templates: body.resources.templates ?? [] }
      const message = validateLinks(normalized)
      if (message) return reply.code(422).send({ message })
      try {
        await archives.saveRecovery(current.resources)
      } catch {
        return reply.code(500).send({ message: '无法保存恢复前备份，请检查磁盘可用空间和权限。' })
      }
      const result = update.immediate(body.revision, normalized)
      if (result.conflict) return reply.code(409).send({ message: '账本已更新，请载入最新数据后再恢复' })
      if (result.message) return reply.code(422).send({ message: result.message })
      archives.notifyDataChanged()
      return read()
    }),
  )
  app.post<{ Body: { revision: number; confirm: 'RESET'; clearLocalBackups?: boolean } }>(
    `${prefix}/settings/reset`, { schema: { body: resetSchema } },
    async ({ body }, reply) => archives.serialize(() => {
      try {
        if (!reset.immediate(body.revision, body.clearLocalBackups === true)) {
          return reply.code(409).send({ message: '数据已更新，请重新确认重置' })
        }
      } catch (error) {
        app.log.error({ err: error }, '重置账本失败')
        return reply.code(500).send({ message: body.clearLocalBackups
          ? '重置失败，当前账本仍保留。请检查本地备份目录权限后重试。'
          : '重置账本失败，请重试。' })
      }
      onReset()
      archives.notifyDataChanged()
      return read()
    }),
  )
}
