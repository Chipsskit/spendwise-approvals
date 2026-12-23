import {
  convertToPaise,
  formatMoney,
  formatMoneyShort,
  parseAmount,
  rupees,
  toAmountInput,
} from './money.ts'
import type { ExchangeRates } from './money.ts'

const rates: ExchangeRates = { INR: 100, USD: 8_750, EUR: 9_500, GBP: 11_000, JPY: 58 }

describe('parseAmount', () => {
  it.each([
    ['1250', 'INR', 125_000],
    ['1,25,000.50', 'INR', 12_500_050],
    ['0.1', 'INR', 10],
    [' 42.05 ', 'USD', 4_205],
    ['1500', 'JPY', 1_500],
  ] as const)('reads "%s" %s as %i minor units', (input, currency, expected) => {
    expect(parseAmount(input, currency)).toBe(expected)
  })

  it.each([
    ['', 'INR'],
    ['abc', 'INR'],
    ['-5', 'INR'],
    ['1.234', 'INR'],
    ['1e5', 'INR'],
    ['10.5', 'JPY'],
  ] as const)('rejects "%s" for %s', (input, currency) => {
    expect(parseAmount(input, currency)).toBeNull()
  })

  it('does not lose a paisa where decimal maths would', () => {
    expect(1.15 * 100).not.toBe(115) // the bug this module exists to avoid
    expect(parseAmount('1.15', 'INR')).toBe(115)
  })
})

it.each([
  [125_050, 'INR', '1250.50'],
  [5, 'INR', '0.05'],
  [1_500, 'JPY', '1500'],
] as const)('toAmountInput turns %i %s back into "%s"', (minor, currency, text) => {
  expect(toAmountInput(minor, currency)).toBe(text)
  expect(parseAmount(text, currency)).toBe(minor)
})

describe('convertToPaise', () => {
  it('converts currencies with and without decimals', () => {
    expect(convertToPaise(10_000, 'USD', rates)).toBe(rupees(8_750))
    expect(convertToPaise(1_000, 'JPY', rates)).toBe(rupees(580))
    expect(convertToPaise(125_050, 'INR', rates)).toBe(125_050)
  })

  it('always returns a whole number of paise', () => {
    expect(Number.isInteger(convertToPaise(333, 'USD', rates))).toBe(true)
  })
})

it('formats money with Indian digit grouping', () => {
  expect(formatMoney(rupees(1_234_567))).toBe('₹12,34,567.00')
  expect(formatMoney(1_500, 'JPY')).toMatch(/1,500$/)
})

it.each([
  [rupees(85_000), '₹85,000'],
  [rupees(420_000), '₹4.2 L'],
  [rupees(500_000), '₹5 L'],
  [rupees(13_500_000), '₹1.35 Cr'],
  [rupees(-120_000), '-₹1.2 L'],
])('shortens %i paise to %s', (paise, expected) => {
  expect(formatMoneyShort(paise)).toBe(expected)
})
