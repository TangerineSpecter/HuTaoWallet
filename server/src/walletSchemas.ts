const text = { type: 'string', maxLength: 2000 }
const name = { type: 'string', minLength: 1, maxLength: 200 }
const currency = { type: 'string', pattern: '^[A-Z]{3}$' }
const date = { type: 'string', format: 'date' }
const monthDay = { type: 'integer', minimum: 1, maximum: 31 }
const periodMarker = { type: 'string', pattern: '^[0-9]{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12][0-9]|3[01]))?|-Q[1-4])?$' }
const money = { type: 'number', minimum: -1e12, maximum: 1e12 }
const positiveMoney = { ...money, exclusiveMinimum: 0 }
const nonNegativeMoney = { ...money, minimum: 0 }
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
  excludeFromReports: bool,
  reimbursable: bool,
  reimbursementOf: name,
  refundOf: name,
  settledSourceAmount: positiveMoney,
  type: choices(0, 1, 2, 3), icon: name,
  occurrence: { type: 'string', minLength: 1, maxLength: 240 },
  repaymentRequestedCents: { type: 'integer', minimum: 0, maximum: 2e14 },
  balanceEffects: { ...list(object({
    accountId: name, cents: { type: 'integer', minimum: -2e14, maximum: 2e14 },
    rateFromEntry: { type: 'number', exclusiveMinimum: 0 },
  }, ['rateFromEntry'])), minItems: 1, maxItems: 2 },
}, [
  'subCategory', 'tags', 'toAccount', 'debtAccount', 'originalAmount', 'originalCurrency',
  'exchangeRate', 'transferExchange', 'balanceAdjustment', 'excludeFromReports',
  'reimbursable', 'reimbursementOf', 'refundOf', 'settledSourceAmount',
  'occurrence', 'balanceEffects', 'repaymentRequestedCents',
])

const bookBudget = object({
  monthly: nonNegativeMoney,
  categories: { type: 'object', additionalProperties: nonNegativeMoney },
  rollover: bool,
}, ['rollover'])

const template = object({
  id: name, label: name, category: name, subCategory: text, name,
  amount: positiveMoney, account: name, toAccount: name, debtAccount: name,
  type: choices(0, 1, 2, 3), icon: name, remark: text, book: name,
  reimbursable: bool, excludeFromReports: bool,
}, ['subCategory', 'toAccount', 'debtAccount', 'remark', 'book', 'reimbursable', 'excludeFromReports'])

export const resourceSchemas = {
  books: list(object({ id: name, name, description: text, currency })),
  categories: { type: 'object', additionalProperties: list(category) },
  tags: list(object({ id: name, name, color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' }, description: text }, ['description'])),
  records: list(record),
  accounts: object({
    assets: list(object({
      ...account,
      type: choices('电子钱包', '储蓄卡', '充值账户', '理财账户', '借出', '押金', '代垫', '应收款'),
      category: choices('资金账户', '充值账户', '理财账户', '应收应付'),
      money: text,
      dueDate: date,
    }, ['money', 'dueDate'])),
    debts: list(object({
      ...account,
      category: choices('信用账户', '应收应付'),
      type: choices('信用负债', '借入', '应付款'),
      creditLimit: nonNegativeMoney,
      repayDay: monthDay,
      repayTrackedOn: date,
      billing,
      dueDate: date,
    }, ['type', 'creditLimit', 'repayDay', 'repayTrackedOn', 'billing', 'dueDate'])),
  }),
  reminders: list(object({
    id: name, bank: name, icon: name, statementLabel: text, dueLabel: text,
    urgencyText: text, urgent: bool, amount: money, paid: bool,
    currency, creditAccount: name, ruleId: name, occurrenceMonth: periodMarker,
  }, ['currency', 'creditAccount', 'ruleId', 'occurrenceMonth'])),
  'periodic-rules': list(object({
    id: name, name, kind: choices('收入', '支出', '转账'), category: name, account: name,
    toAccount: name,
    amount: positiveMoney, day: monthDay,
    frequency: choices('monthly', 'weekly', 'quarterly', 'yearly'),
    weekday: { type: 'integer', minimum: 1, maximum: 7 },
    monthOfYear: { type: 'integer', minimum: 1, maximum: 12 },
    active: bool, iconSvg: name, book: name, autoPost: bool, startsOn: date, processedThrough: periodMarker,
  }, ['toAccount', 'frequency', 'weekday', 'monthOfYear', 'book', 'autoPost', 'startsOn', 'processedThrough'])),
  budgets: object({
    monthly: nonNegativeMoney,
    categories: { type: 'object', additionalProperties: nonNegativeMoney },
    rollover: bool,
    byBook: { type: 'object', additionalProperties: bookBudget },
  }, ['rollover', 'byBook']),
  templates: list(template),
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

// templates is optional in backupResources to remain backward-compatible with older v1 backups.
const backupResources = object(resourceSchemas, ['templates'])
export const backupRestoreSchema = object({ revision: revisionSchema, version: choices(1), resources: backupResources })
export const backupFileSchema = object({ version: choices(1), exportedAt: { type: 'string', format: 'date-time' }, resources: backupResources })
