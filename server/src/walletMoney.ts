export function toAccountCents(amount: number) {
  const [coefficient, exponent = '0'] = String(amount).split('e')
  return Math.round(Number(`${coefficient}e${Number(exponent) + 2}`))
}

export interface TransferExchange {
  fromCurrency: string
  toCurrency: string
  rate: number
  settlementUnit?: 'currency'
}

const currencyUnits = new Map<string, number>()

export function currencyUnitCents(currency: string) {
  const cached = currencyUnits.get(currency)
  if (cached !== undefined) return cached
  let unit = 1
  try {
    const { maximumFractionDigits } = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
    unit = 10 ** Math.max(0, 2 - (maximumFractionDigits ?? 2))
  } catch {
    unit = 1
  }
  currencyUnits.set(currency, unit)
  return unit
}

function decimalParts(value: number) {
  const [coefficient, exponent = '0'] = String(value).split('e')
  const [whole, fraction = ''] = coefficient.split('.')
  return { coefficient: BigInt(whole + fraction), exponent: Number(exponent) - fraction.length }
}

// Round the decimal product once, in units supported by the cent-based ledger.
export function convertToAccountCents(amount: number, rate: number, unit = 1) {
  if (!Number.isFinite(amount) || !Number.isFinite(rate) || amount <= 0 || rate <= 0) return NaN
  const source = decimalParts(amount)
  const quote = decimalParts(rate)
  const exponent = source.exponent + quote.exponent + 2
  const numerator = source.coefficient * quote.coefficient * 10n ** BigInt(Math.max(0, exponent))
  const divisor = BigInt(unit) * 10n ** BigInt(Math.max(0, -exponent))
  return Number(((numerator + divisor / 2n) / divisor) * BigInt(unit))
}

export function transferCreditCents(amount: number, exchange: TransferExchange) {
  const unit = exchange.settlementUnit ? currencyUnitCents(exchange.toCurrency) : 1
  return convertToAccountCents(amount, exchange.rate, unit)
}
