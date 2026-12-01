import { Static, Type } from 'typebox'
import {
  DateTimeSchema,
  MAX_AMOUNT,
  MoneySchema,
  StringSchema,
  UuidSchema
} from './000-common.js'
import { BillingErrorCodeType } from './errors.js'
import { Invoice, InvoiceSchema } from './invoices.js'
import { ReceiptSchema } from './receipts.js'

export const PaymentMethodEnum = {
  Cash: 'cash',
  BankTransfer: 'bank-transfer'
} as const

export type PaymentMethodType =
  (typeof PaymentMethodEnum)[keyof typeof PaymentMethodEnum]

export const PAYMENT_METHODS: readonly PaymentMethodType[] =
  Object.values(PaymentMethodEnum)

export const PaymentMethodSchema = Type.Union([
  Type.Literal('cash'),
  Type.Literal('bank-transfer')
])

export const PaymentStatusEnum = {
  Completed: 'completed',
  Failed: 'failed'
} as const

export const PaymentStatusSchema = Type.Union([
  Type.Literal('completed'),
  Type.Literal('failed')
])

export const PaymentSchema = Type.Object({
  id: UuidSchema,
  invoiceId: UuidSchema,
  paymentMethod: PaymentMethodSchema,
  amount: MoneySchema,
  paymentDate: DateTimeSchema,
  referenceNumber: Type.String(),
  status: PaymentStatusSchema
})

export const PaymentRowSchema = Type.Object({
  id: Type.String(),
  invoice_id: Type.String(),
  payment_method: PaymentMethodSchema,
  amount_cents: Type.Number(),
  payment_date: Date,
  reference_number: Type.String(),
  status: PaymentStatusSchema
})

export const CreatePaymentSchema = Type.Object(
  {
    amount: Type.Number({ exclusiveMinimum: 0, maximum: MAX_AMOUNT }),
    paymentMethod: PaymentMethodSchema,
    externalReference: Type.Optional(StringSchema)
  },
  { additionalProperties: false }
)

export const PaymentResultSchema = Type.Object({
  payment: PaymentSchema,
  invoice: InvoiceSchema,
  receipt: ReceiptSchema
})

export type PaymentResult =
  | { success: true; payment: Payment; invoice: Invoice }
  | {
    success: false
    error: { code: BillingErrorCodeType; message: string }
    invoice: Invoice
  }

export interface Payment extends Static<typeof PaymentSchema> {}

export interface PaymentRow extends Static<typeof PaymentRowSchema> {}
