export const BillingErrorCode = {
  InvalidAmount: 'INVALID_AMOUNT',
  InvalidQuantity: 'INVALID_QUANTITY',
  InvalidTaxRate: 'INVALID_TAX_RATE',
  InvalidItems: 'INVALID_ITEMS',
  InvalidPaymentMethod: 'INVALID_PAYMENT_METHOD',
  InvalidReference: 'INVALID_REFERENCE',
  InvoiceSettled: 'INVOICE_ALREADY_SETTLED',
  InvoiceMismatch: 'INVOICE_MISMATCH',
  PaymentNotCompleted: 'PAYMENT_NOT_COMPLETED',
  DuplicateReference: 'DUPLICATE_REFERENCE',
  InvoiceNotFound: 'INVOICE_NOT_FOUND'
} as const

export type BillingErrorCodeType = typeof BillingErrorCode[keyof typeof BillingErrorCode]

export class BillingError extends Error {
  readonly code: BillingErrorCodeType

  constructor (code: BillingErrorCodeType, message: string) {
    super(message)
    this.name = 'BillingError'
    this.code = code
  }
}

export const STATUS_BY_CODE: Partial<Record<BillingErrorCodeType, number>> = {
  [BillingErrorCode.InvoiceNotFound]: 404,
  [BillingErrorCode.InvoiceSettled]: 409,
  [BillingErrorCode.DuplicateReference]: 409
}
