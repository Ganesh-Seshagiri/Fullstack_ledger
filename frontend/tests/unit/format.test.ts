import { describe, expect, it } from 'vitest'
import {
  createIdempotencyKey,
  formatCurrency,
  formatShortId,
  isValidObjectId,
  roundCurrencyAmount,
} from '../../src/utils/format'

describe('currency and identifier formatting', () => {
  it('formats INR using Indian numbering separators', () => {
    expect(formatCurrency(125000, 'INR')).toBe('₹1,25,000.00')
    expect(formatCurrency(0, 'INR')).toBe('₹0.00')
  })

  it('formats non-INR currencies without throwing', () => {
    expect(formatCurrency(1250.5, 'USD')).toBe('$1,250.50')
  })

  it('validates MongoDB 24-character hex ObjectIds', () => {
    expect(isValidObjectId('67a1b2c3d4e5f67890123456')).toBe(true)
    expect(isValidObjectId('not-an-id')).toBe(false)
    expect(isValidObjectId('67a1b2c3d4e5f6789012345')).toBe(false)
  })

  it('generates distinct prefixed idempotency keys', () => {
    const a = createIdempotencyKey('tx')
    const b = createIdempotencyKey('tx')
    expect(a).toMatch(/^tx_/)
    expect(a).not.toBe(b)
  })

  it('rounds amounts cleanly to 2 decimal places', () => {
    expect(roundCurrencyAmount(10.005)).toBe(10.01)
    expect(formatShortId('67a1b2c3d4e5f67890123456')).toBe('67a1b2…3456')
  })
})
