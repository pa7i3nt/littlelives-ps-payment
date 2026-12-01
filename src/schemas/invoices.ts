import { Static, Type } from 'typebox'
import {
  DateTimeSchema,
  MAX_AMOUNT,
  MoneySchema,
  StringSchema,
  UuidSchema
} from './000-common.js'

export const InvoiceStatusEnum = {
  Unpaid: 'unpaid',
  PartiallyPaid: 'partially-paid',
  Paid: 'paid',
  Overpaid: 'overpaid'
} as const

export type InvoiceStatusType =
  (typeof InvoiceStatusEnum)[keyof typeof InvoiceStatusEnum]

const InvoiceStatusSchema = Type.Union([
  Type.Literal('unpaid'),
  Type.Literal('partially-paid'),
  Type.Literal('paid'),
  Type.Literal('overpaid')
])

export const InvoiceItemSchema = Type.Object({
  id: UuidSchema,
  description: StringSchema,
  quantity: Type.Integer(),
  unitPrice: MoneySchema,
  lineTotal: MoneySchema,
  taxRate: Type.Number(),
  taxAmount: MoneySchema
})

export const InvoiceItemBodySchema = Type.Object({
  id: Type.Optional(UuidSchema),
  description: StringSchema,
  quantity: Type.Integer(),
  unitPrice: MoneySchema
})

export const InvoiceSchema = Type.Object({
  id: UuidSchema,
  invoiceNumber: Type.String(),
  invoiceDate: DateTimeSchema,
  items: Type.Array(InvoiceItemSchema),
  totalAmount: MoneySchema,
  totalTax: MoneySchema,
  outstandingAmount: MoneySchema,
  status: InvoiceStatusSchema
})

export const InvoiceTotalsSchema = Type.Object({
  items: Type.Array(InvoiceItemSchema),
  subtotal: MoneySchema,
  totalTax: MoneySchema,
  totalAmount: MoneySchema
})

export const InvoiceItemRowSchema = Type.Object({
  id: Type.String(),
  invoice_id: Type.String(),
  position: Type.Number(),
  description: Type.String(),
  quantity: Type.Number(),
  unit_price_cents: Type.Number(),
  line_total_cents: Type.Number(),
  tax_rate: Type.String(),
  tax_amount_cents: Type.Number()
})

export const InvoiceRowSchema = Type.Object({
  id: Type.String(),
  invoice_number: Type.String(),
  invoice_date: Date,
  tax_rate: Type.String(),
  subtotal_cents: Type.Number(),
  total_tax_cents: Type.Number(),
  total_amount_cents: Type.Number(),
  outstanding_amount_cents: Type.Number(),
  status: InvoiceStatusSchema
})

export const CreateInvoiceSchema = Type.Object(
  {
    items: Type.Array(
      Type.Object(
        {
          description: StringSchema,
          quantity: Type.Integer({ minimum: 1 }),
          unitPrice: Type.Number({ minimum: 0, maximum: MAX_AMOUNT })
        },
        { additionalProperties: false }
      ),
      { minItems: 1, maxItems: 100 }
    ),
    taxRate: Type.Optional(
      Type.Number({ minimum: 0, maximum: 1, default: 0.07 })
    )
  },
  { additionalProperties: false }
)

export interface Invoice extends Static<typeof InvoiceSchema> {}

export interface InvoiceItem extends Static<typeof InvoiceItemSchema> {}

export interface InvoiceTotals extends Static<typeof InvoiceTotalsSchema> {}

export interface InvoiceItemBody extends Static<typeof InvoiceItemBodySchema> {}

export interface InvoiceRow extends Static<typeof InvoiceRowSchema> {}

export interface InvoiceItemRow extends Static<typeof InvoiceItemRowSchema> {}
