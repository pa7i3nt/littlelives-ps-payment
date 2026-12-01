import { Type } from 'typebox'

export const ErrorSchema = Type.Object({
  message: Type.String(),
  code: Type.Optional(Type.String())
})

export const StringSchema = Type.String({
  minLength: 1,
  maxLength: 255
})

export const DateTimeSchema = Type.Unsafe<Date>({ type: 'string', format: 'date-time' })

export const UuidSchema = Type.String({ format: 'uuid' })

export const IdParamsSchema = Type.Object({ id: UuidSchema })

export const MoneySchema = Type.Number({
  description: 'Decimal amount, 2 decimal places'
})

export const MAX_AMOUNT_CENTS = 999_999_999_999

export const MAX_AMOUNT = MAX_AMOUNT_CENTS / 100

export const RATE_SCALE = 1_000_000n

export const DEFAULT_TAX_RATE = 0.07 // 7% GST
