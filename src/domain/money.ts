/**
 * Money rules.
 *
 * Amounts are whole numbers in the smallest unit of their currency (paise, cents). Floating point
 * cannot represent most decimals exactly (0.1 + 0.2 !== 0.3), so rupees never exist as decimals here.
 */

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY'] as const
export type Currency = (typeof CURRENCIES)[number]

/** Number of decimal places each currency uses. Yen has none, which breaks any "divide by 100" shortcut. */
const DECIMALS: Record<Currency, number> = { INR: 2, USD: 2, EUR: 2, GBP: 2, JPY: 0 }

/** Paise for one whole unit of each currency. Example: 1 USD = 8,750 paise = ₹87.50. */
export type ExchangeRates = Record<Currency, number>

export const rupees = (amount: number): number => Math.round(amount * 100)

/**
 * Reads what a person typed ("1,250.50") as minor units. Returns null when it is not a valid amount.
 * Works on the text, never on a decimal number, so "1250.10" cannot become 125009.99.
 */
export function parseAmount(input: string, currency: Currency): number | null {
  const cleaned = input.replaceAll(',', '').trim()
  const match = /^(\d{1,9})(?:\.(\d+))?$/.exec(cleaned)
  if (!match) return null

  const decimals = DECIMALS[currency]
  const whole = match[1] ?? ''
  const fraction = match[2] ?? ''
  if (fraction.length > decimals) return null

  return Number(whole + fraction.padEnd(decimals, '0'))
}

/** The reverse of parseAmount: 125050 becomes "1250.50". Used to fill the form when a claim is edited. */
export function toAmountInput(amountMinor: number, currency: Currency): string {
  const decimals = DECIMALS[currency]
  if (decimals === 0) return String(amountMinor)
  const digits = String(amountMinor).padStart(decimals + 1, '0')
  return `${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`
}

export function convertToPaise(
  amountMinor: number,
  currency: Currency,
  rates: ExchangeRates,
): number {
  return Math.round((amountMinor * rates[currency]) / 10 ** DECIMALS[currency])
}

// Creating an Intl.NumberFormat is slow compared with using one, so each formatter is built once.
const formatters = new Map<Currency, Intl.NumberFormat>()

export function formatMoney(amountMinor: number, currency: Currency = 'INR'): string {
  let formatter = formatters.get(currency)
  if (!formatter) {
    const decimals = DECIMALS[currency]
    formatter = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
    formatters.set(currency, formatter)
  }
  return formatter.format(amountMinor / 10 ** DECIMALS[currency])
}

/** For sentences: ₹1,500 instead of ₹1,500.00, but still ₹1,500.50. */
export const formatMoneyInText = (paise: number): string => formatMoney(paise).replace(/\.00$/, '')

const LAKH = 100_000
const CRORE = 10_000_000

/** Short form for summaries: ₹85,000, ₹4.2 L, ₹1.35 Cr. Tables always show the exact amount. */
export function formatMoneyShort(paise: number): string {
  const sign = paise < 0 ? '-' : ''
  const amount = Math.abs(paise) / 100
  if (amount >= CRORE) return `${sign}₹${trimZeros((amount / CRORE).toFixed(2))} Cr`
  if (amount >= LAKH) return `${sign}₹${trimZeros((amount / LAKH).toFixed(1))} L`
  return `${sign}₹${Math.round(amount).toLocaleString('en-IN')}`
}

const trimZeros = (value: string): string => value.replace(/\.?0+$/, '')
