import { sql } from 'drizzle-orm'
import { check, foreignKey, index, integer, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core'

export const accounts = sqliteTable('accounts', {
  id: integer('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type', { enum: ['cash', 'wallet', 'bank', 'credit_card'] }).notNull(),
  openingBalanceCents: integer('opening_balance_cents').notNull().default(0),
  openedOn: text('opened_on').notNull(),
}, (table) => [
  check('accounts_opening_balance_integer', sql`typeof(${table.openingBalanceCents}) = 'integer'`),
])

export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey(),
  name: text('name').notNull(),
  kind: text('kind', { enum: ['income', 'expense'] }).notNull(),
}, (table) => [
  unique('categories_kind_name_unique').on(table.kind, table.name),
  unique('categories_id_kind_unique').on(table.id, table.kind),
])

export const transactions = sqliteTable('transactions', {
  id: integer('id').primaryKey(),
  bookedOn: text('booked_on').notNull(),
  kind: text('kind', { enum: ['income', 'expense', 'transfer'] }).notNull(),
  amountCents: integer('amount_cents').notNull(),
  fromAccountId: integer('from_account_id').references(() => accounts.id),
  toAccountId: integer('to_account_id').references(() => accounts.id),
  categoryId: integer('category_id'),
  note: text('note'),
  createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index('transactions_booked_on_id_idx').on(table.bookedOn, table.id),
  foreignKey({
    name: 'transactions_category_kind_fk',
    columns: [table.categoryId, table.kind],
    foreignColumns: [categories.id, categories.kind],
  }),
  check('transactions_positive_amount', sql`typeof(${table.amountCents}) = 'integer' AND ${table.amountCents} > 0`),
  check('transactions_accounts_by_kind', sql`
    (${table.kind} = 'income' AND ${table.fromAccountId} IS NULL AND ${table.toAccountId} IS NOT NULL AND ${table.categoryId} IS NOT NULL)
    OR (${table.kind} = 'expense' AND ${table.fromAccountId} IS NOT NULL AND ${table.toAccountId} IS NULL AND ${table.categoryId} IS NOT NULL)
    OR (${table.kind} = 'transfer' AND ${table.fromAccountId} IS NOT NULL AND ${table.toAccountId} IS NOT NULL
      AND ${table.fromAccountId} <> ${table.toAccountId} AND ${table.categoryId} IS NULL)
  `),
])

// Each resource is replaced atomically with the other resources changed by a UI action.
export const walletResources = sqliteTable('wallet_resources', {
  name: text('name').primaryKey(),
  value: text('value').notNull(),
}, (table) => [
  check('wallet_resources_valid_json', sql`json_valid(${table.value})`),
])

export const walletVersion = sqliteTable('wallet_version', {
  id: integer('id').primaryKey(),
  revision: integer('revision').notNull(),
}, (table) => [
  check('wallet_version_singleton', sql`${table.id} = 1 AND ${table.revision} >= 0`),
])

export const exchangeRates = sqliteTable('exchange_rates', {
  code: text('code').primaryKey(),
  rateToCny: text('rate_to_cny').notNull(),
  quotedOn: text('quoted_on').notNull(),
  syncedAt: text('synced_at').notNull(),
})
