import type Database from 'better-sqlite3'
import type { FastifyInstance } from 'fastify'

const currencies = [
  'USD', 'EUR', 'JPY', 'GBP', 'HKD', 'MOP', 'TWD', 'KRW', 'SGD', 'THB', 'MYR', 'IDR',
  'VND', 'PHP', 'AUD', 'NZD', 'CAD', 'CHF', 'SEK', 'NOK', 'DKK', 'INR', 'AED', 'SAR',
  'MXN', 'BRL', 'ZAR', 'TRY',
]
const currencySet = new Set(currencies)
const endpoint = new URL('https://api.frankfurter.dev/v2/rates')
endpoint.searchParams.set('base', 'CNY')
endpoint.searchParams.set('quotes', currencies.join(','))

interface Quote { base: string; quote: string; date: string; rate: number }
interface CachedRate { code: string; rateToCny: string; quotedOn: string; syncedAt: string }

const intervalMs = 60_000
const retryMs = 10 * intervalMs

// The Shanghai 09:00 boundary falls at 01:00 UTC.
function syncDay(time: number) {
  return new Date(time - 60 * intervalMs).toISOString().slice(0, 10)
}

export function registerExchangeRates(app: FastifyInstance, sqlite: Database.Database, fetchRates = fetch) {
  const load = sqlite.prepare<[], CachedRate>(`
    SELECT code, rate_to_cny AS rateToCny, quoted_on AS quotedOn, synced_at AS syncedAt
    FROM exchange_rates
  `)
  const insert = sqlite.prepare<CachedRate>(`
    INSERT INTO exchange_rates (code, rate_to_cny, quoted_on, synced_at)
    VALUES (@code, @rateToCny, @quotedOn, @syncedAt)
    ON CONFLICT(code) DO UPDATE SET
      rate_to_cny = CASE WHEN excluded.quoted_on >= quoted_on THEN excluded.rate_to_cny ELSE rate_to_cny END,
      quoted_on = MAX(excluded.quoted_on, quoted_on), synced_at = excluded.synced_at
  `)
  const save = sqlite.transaction((quotes: CachedRate[]) => {
    for (const quote of quotes) insert.run(quote)
  })

  function read() {
    const rows = load.all()
    const syncedAt = rows.reduce<string | null>((latest, row) => !latest || row.syncedAt > latest ? row.syncedAt : latest, null)
    const byCode = new Map(rows.map(row => [row.code, row]))
    return {
      base: 'CNY',
      source: 'Frankfurter',
      syncedAt,
      rates: currencies.flatMap(code => {
        const row = byCode.get(code)
        return row ? [{ code, rateToCny: Number(row.rateToCny), quotedOn: row.quotedOn }] : []
      }),
    }
  }

  let pending: Promise<void> | undefined
  let lastAttempt = 0
  let generation = 0
  let stopping = false
  const shutdown = new AbortController()

  function refresh() {
    if (pending) return pending
    lastAttempt = Date.now()
    const currentGeneration = generation
    pending = (async () => {
      const response = await fetchRates(endpoint, {
        signal: AbortSignal.any([shutdown.signal, AbortSignal.timeout(12_000)]),
        headers: { Accept: 'application/json' },
      })
      if (!response.ok) throw new Error(`Frankfurter HTTP ${response.status}`)
      const rows: unknown = await response.json()
      if (!Array.isArray(rows)) throw new Error('Frankfurter 返回了无效的汇率列表')
      const syncedAt = new Date().toISOString()
      const quotes = (rows as Quote[]).filter(row =>
        row && row.base === 'CNY' && currencySet.has(row.quote) &&
        typeof row.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.date) &&
        Number.isFinite(row.rate) && row.rate > 0 && Number.isFinite(1 / row.rate),
      ).map(row => ({
        code: row.quote, rateToCny: String(1 / row.rate), quotedOn: row.date, syncedAt,
      }))
      if (quotes.length === 0) throw new Error('Frankfurter 未返回可用汇率')
      if (currentGeneration === generation && !stopping) save.immediate(quotes)
    })().finally(() => { pending = undefined })
    return pending
  }

  function tick() {
    if (stopping || Date.now() - lastAttempt < retryMs) return
    const { syncedAt } = read()
    if (syncedAt && syncDay(Date.parse(syncedAt)) === syncDay(Date.now())) return
    void refresh().catch(error => {
      if (!stopping) app.log.warn({ err: error }, '汇率同步失败，将保留上次成功取得的汇率')
    })
  }

  const timer = setInterval(tick, intervalMs).unref()
  app.addHook('onReady', async () => { tick() })
  app.addHook('preClose', async () => {
    clearInterval(timer)
    stopping = true
    shutdown.abort()
    await pending?.catch(() => {})
  })

  app.get('/api/v1/exchange-rates', async (_request, reply) => reply.header('Cache-Control', 'no-store').send(read()))
  app.post('/api/v1/exchange-rates/sync', async (_request, reply) => {
    if (!pending && Date.now() - lastAttempt < 30_000) {
      const cached = read()
      if (cached.syncedAt && Date.now() - Date.parse(cached.syncedAt) < 30_000) return cached
      return reply.code(429).send({ message: '请在 30 秒后重试汇率同步' })
    }
    try {
      await refresh()
      return read()
    } catch (error) {
      if (!stopping) app.log.warn({ err: error }, '手动汇率同步失败')
      return reply.code(502).send({ message: '暂时无法连接汇率数据源，请稍后重试' })
    }
  })

  return () => {
    generation++
    lastAttempt = 0
    if (pending) void pending.catch(() => {}).then(tick)
    else tick()
  }
}
