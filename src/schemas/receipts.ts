import { Static, Type } from 'typebox'
import { DateTimeSchema, MoneySchema, UuidSchema } from './000-common.js'

export const ReceiptItemSchema = Type.Object({
  invoiceItemId: Type.Union([UuidSchema, Type.Null()]),
  description: Type.String(),
  amountApplied: MoneySchema,
  remainingOnItem: MoneySchema
})

export const ReceiptSchema = Type.Object({
  id: UuidSchema,
  paymentId: UuidSchema,
  receiptNumber: Type.String(),
  receiptDate: DateTimeSchema,
  totalPaid: MoneySchema,
  remainingBalance: MoneySchema,
  items: Type.Array(ReceiptItemSchema)
})

export const ReceiptItemRowSchema = Type.Object({
  receipt_id: Type.String(),
  position: Type.Number(),
  invoice_item_id: Type.Union([Type.String(), Type.Null()]),
  description: Type.String(),
  amount_applied_cents: Type.Number(),
  remaining_on_item_cents: Type.Number()
})

export const ReceiptRowSchema = Type.Object({
  id: Type.String(),
  payment_id: Type.String(),
  receipt_number: Type.String(),
  receipt_date: Date,
  total_paid_cents: Type.Number(),
  remaining_balance_cents: Type.Number()
})

export interface Receipt extends Static<typeof ReceiptSchema> {}

export interface ReceiptItem extends Static<typeof ReceiptItemSchema> {}

export interface ReceiptItemRow extends Static<typeof ReceiptItemRowSchema> {}

export interface ReceiptRow extends Static<typeof ReceiptRowSchema> {}
