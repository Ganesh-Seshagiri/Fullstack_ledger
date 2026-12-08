import { describe, expect, it } from 'vitest'
import { loginSchema, registerSchema } from '../../src/features/auth/authSchema'
import { transferFormSchema } from '../../src/features/transfers/transferSchema'

describe('Zod validation contracts', () => {
  it('enforces backend password length >= 6 on registration', () => {
    const invalid = registerSchema.safeParse({
      name: 'Priya Nair',
      email: 'priya@example.com',
      password: '12345',
    })
    expect(invalid.success).toBe(false)

    const valid = registerSchema.safeParse({
      name: 'Priya Nair',
      email: 'priya@example.com',
      password: 'secretpassword',
    })
    expect(valid.success).toBe(true)
  })

  it('requires non-empty credentials on login', () => {
    expect(loginSchema.safeParse({ email: 'bad', password: '' }).success).toBe(false)
  })

  it('prevents same-account transfers and invalid decimal precision', () => {
    const sameAccount = transferFormSchema.safeParse({
      fromAccount: '67a1b2c3d4e5f67890123401',
      toAccount: '67a1b2c3d4e5f67890123401',
      amountInput: '500',
    })
    expect(sameAccount.success).toBe(false)

    const threeDecimals = transferFormSchema.safeParse({
      fromAccount: '67a1b2c3d4e5f67890123401',
      toAccount: '67a1b2c3d4e5f67890123402',
      amountInput: '500.123',
    })
    expect(threeDecimals.success).toBe(false)

    const valid = transferFormSchema.safeParse({
      fromAccount: '67a1b2c3d4e5f67890123401',
      toAccount: '67a1b2c3d4e5f67890123402',
      amountInput: '500.50',
    })
    expect(valid.success).toBe(true)
  })
})
