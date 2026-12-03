const text = { type: 'string', maxLength: 2000 }
const name = { type: 'string', minLength: 1, maxLength: 200 }
const currency = { type: 'string', pattern: '^[A-Z]{3}$' }
const date = { type: 'string', format: 'date' }
const month = { type: 'string', pattern: '^[0-9]{4}-(0[1-9]|1[0-2])$' }
const monthDay = { type: 'integer', minimum: 1, maximum: 31 }
const money = { type: 'number', minimum: -1e12, maximum: 1e12 }
const positiveMoney = { ...money, exclusiveMinimum: 0 }
const bool = { type: 'boolean' }
const choices = (...values: Array<string | number>) => ({ enum: values })
const list = (items: object) => ({ type: 'array', items })
const object = (properties: Record<string, object>, optional: string[] = []) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required: Object.keys(properties).filter(key => !optional.includes(key)),
})

const category = object({
  name, icon: name, type: choices(0, 1, 2, 3),
  subCategories: list(object({ name, icon: name })),
})
const account = { id: name, name, remark: text, path: name, balance: money, currency }
const maxCents = { type: 'integer', minimum: 0, maximum: 1e14 }
const billing = object({
  closingDay: monthDay,
  statements: list(object({ closedOn: date, dueOn: date, amountCents: maxCents })),
  installments: list(object({
    id: name, name, firstDueOn: date, months: { type: 'integer', minimum: 2, maximum: 120 },
    principalCents: { ...maxCents, minimum: 1 }, feeCents: maxCents,
  })),
})
const record = object({
  id: name, book: name, date, category: name, subCategory: text, tags: list(name),
  name, remark: { type: 'string' }, account: name, toAccount: name, debtAccount: name,
  amount: positiveMoney, currency, originalAmount: positiveMoney, originalCurrency: currency,
  exchangeRate: { type: 'number', exclusiveMinimum: 0 },
  transferExchange: object({
    fromCurrency: currency, toCurrency: currency, rate: { type: 'number', exclusiveMinimum: 0 },
    settlementUnit: choices('currency'),
  }, ['settlementUnit']),
  balanceAdjustment: choices('balance-only', 'cash-flow'),
  type: choices(0, 1, 2, 3), icon: name,
  occurrence: { type: 'string', minLength: 1, maxLength: 240 },
  repaymentRequestedCents: { type: 'integer', minimum: 0, maximum: 2e14 },
  balanceEffects: { ...list(object({
    accountId: name, cents: { type: 'integer', minimum: -2e14, maximum: 2e14 },
    rateFromEntry: { type: 'number', exclusiveMinimum: 0 },
  }, ['rateFromEntry'])), minItems: 1, maxItems: 2 },
}, ['subCategory', 'tags', 'toAccount', 'debtAccount', 'originalAmount', 'originalCurrency', 'exchangeRate', 'transferExchange', 'balanceAdjustment', 'occurrence', 'balanceEffects', 'repaymentRequestedCents'])

export const resourceSchemas = {
  books: list(object({ id: name, name, description: text, currency })),
  categories: { type: 'object', additionalProperties: list(category) },
  tags: list(object({ id: name, name, color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' }, description: text }, ['description'])),
  records: list(record),
  accounts: object({
    assets: list(object({
      ...account, type: choices('电子钱包', '储蓄卡', '充值账户', '理财账户'),
      category: choices('资金账户', '充值账户', '理财账户'), money: text,
    }, ['money'])),
    debts: list(object({ ...account, category: choices('信用账户'), repayDay: monthDay, repayTrackedOn: date, billing }, ['repayDay', 'repayTrackedOn', 'billing'])),
  }),
  reminders: list(object({
    id: name, bank: name, icon: name, statementLabel: text, dueLabel: text,
    urgencyText: text, urgent: bool, amount: money, paid: bool,
  })),
  'periodic-rules': list(object({
    id: name, name, kind: choices('收入', '支出'), category: name, account: name,
    amount: positiveMoney, day: monthDay,
    active: bool, iconSvg: name, book: name, autoPost: bool, startsOn: date, processedThrough: month,
  }, ['book', 'autoPost', 'startsOn', 'processedThrough'])),
  budgets: object({
    monthly: { ...money, minimum: 0 },
    categories: { type: 'object', additionalProperties: { ...money, minimum: 0 } },
  }),
  settings: object({
    currentBook: name, baseCurrency: currency, weekStart: choices('周一', '周日'),
    billReminder: bool, budgetReminder: bool, desktopReminders: bool,
    dismissedReminders: { ...list({ type: 'string', maxLength: 240 }), uniqueItems: true },
    skippedOccurrences: { ...list({ type: 'string', maxLength: 240 }), uniqueItems: true },
  }, ['dismissedReminders', 'skippedOccurrences', 'desktopReminders']),
  'rate-overrides': {
    type: 'object',
    propertyNames: { pattern: '^(?!CNY)[A-Z]{3}$' },
    additionalProperties: object({
      rateToCny: { type: 'number', exclusiveMinimum: 0, maximum: 1e6 },
      updatedAt: { type: 'string', format: 'date-time' },
    }),
  },
}

export const revisionSchema = { type: 'integer', minimum: 0 }
const recordChanges = {
  ...object({ upsert: list(record), remove: list(name) }, ['upsert', 'remove']),
  minProperties: 1,
}

export const patchSchema = {
  ...object({
    revision: revisionSchema,
    changes: object(resourceSchemas, Object.keys(resourceSchemas)),
    recordChanges,
  }, ['changes', 'recordChanges']),
  anyOf: [
    { required: ['recordChanges'] },
    { required: ['changes'], properties: { changes: { type: 'object', minProperties: 1 } } },
  ],
}
export const resetSchema = object({ revision: revisionSchema, confirm: choices('RESET'), clearLocalBackups: bool }, ['clearLocalBackups'])

const backupResources = object(resourceSchemas)
export const backupRestoreSchema = object({ revision: revisionSchema, version: choices(1), resources: backupResources })
export const backupFileSchema = object({ version: choices(1), exportedAt: { type: 'string', format: 'date-time' }, resources: backupResources })
