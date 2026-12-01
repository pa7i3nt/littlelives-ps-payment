import { FastifyReply } from 'fastify'
import { randomBytes, randomUUID } from 'node:crypto'
import {
  MAX_AMOUNT,
  MAX_AMOUNT_CENTS,
  RATE_SCALE
} from './schemas/000-common.js'
import {
  BillingError,
  BillingErrorCode,
  STATUS_BY_CODE
} from './schemas/errors.js'

function datePart (date: Date): string {
  return date.toISOString().slice(0, 10).replaceAll('-', '')
}

function randomPart (): string {
  return randomBytes(5).toString('hex').toUpperCase()
}

export const newId = (): string => randomUUID()
export const newInvoiceNumber = (date = new Date()) =>
  `INV-${datePart(date)}-${randomPart()}`
export const newPaymentReference = (date = new Date()) =>
  `PAY-${datePart(date)}-${randomPart()}`
export const newReceiptNumber = (date = new Date()) =>
  `RCP-${datePart(date)}-${randomPart()}`

export const cents = (amount: number) => Math.round(amount * 100)

export const toCents = (
  amount: number,
  field = 'amount',
  { allowZero = true } = {}
): number => {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    throw new BillingError(
      BillingErrorCode.InvalidAmount,
      `${field} must be a finite number`
    )
  }

  const cents = Math.round(amount * 100)
  if (Math.abs(amount * 100 - cents) > 1e-6) {
    throw new BillingError(
      BillingErrorCode.InvalidAmount,
      `${field} must have at most 2 decimal places`
    )
  }
  if (cents < 0) {
    throw new BillingError(
      BillingErrorCode.InvalidAmount,
      `${field} must not be negative`
    )
  }
  if (cents === 0 && !allowZero) {
    throw new BillingError(
      BillingErrorCode.InvalidAmount,
      `${field} must be greater than 0`
    )
  }
  if (cents > MAX_AMOUNT_CENTS) {
    throw new BillingError(
      BillingErrorCode.InvalidAmount,
      `${field} must not exceed ${MAX_AMOUNT}`
    )
  }

  return cents
}

export const fromCents = (cents: number): number => {
  return cents === 0 ? 0 : cents / 100
}

export const assertValidTaxRate = (taxRate: number): void => {
  if (
    typeof taxRate !== 'number' ||
    !Number.isFinite(taxRate) ||
    taxRate < 0 ||
    taxRate > 1
  ) {
    throw new BillingError(
      BillingErrorCode.InvalidTaxRate,
      'taxRate must be a number between 0 and 1'
    )
  }
}

export const applyRate = (cents: number, rate: number): number => {
  const scaledRate = BigInt(Math.round(rate * Number(RATE_SCALE)))
  const product = BigInt(cents) * scaledRate
  return Number((product + RATE_SCALE / 2n) / RATE_SCALE)
}

export const assertWithinLimit = (cents: number, field: string): void => {
  if (cents > MAX_AMOUNT_CENTS) {
    throw new BillingError(
      BillingErrorCode.InvalidAmount,
      `${field} must not exceed ${MAX_AMOUNT}`
    )
  }
}

export const sendBillingError = (reply: FastifyReply, err: unknown) => {
  if (err instanceof BillingError) {
    return reply
      .code(STATUS_BY_CODE[err.code] ?? 400)
      .send({ message: err.message, code: err.code })
  }
  throw err
}

export const isDuplicateEntry = (err: unknown): boolean => {
  return (err as { code?: string })?.code === 'ER_DUP_ENTRY'
}
