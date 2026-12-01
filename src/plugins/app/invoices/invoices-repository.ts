import { FastifyInstance } from 'fastify'
import fp from 'fastify-plugin'
import { Knex } from 'knex'
import {
  applyRate,
  assertValidTaxRate,
  assertWithinLimit,
  cents,
  fromCents,
  newId,
  newInvoiceNumber,
  toCents
} from '../../../helper.js'
import { DEFAULT_TAX_RATE } from '../../../schemas/000-common.js'
import { BillingError, BillingErrorCode } from '../../../schemas/errors.js'
import {
  Invoice,
  InvoiceItem,
  InvoiceItemBody,
  InvoiceItemRow,
  InvoiceRow,
  InvoiceStatusEnum,
  InvoiceStatusType,
  InvoiceTotals
} from '../../../schemas/invoices.js'

declare module 'fastify' {
  export interface FastifyInstance {
    invoicesRepository: ReturnType<typeof createRepository>
  }
}

function createRepository (fastify: FastifyInstance) {
  const { knex } = fastify

  return {
    getInvoiceStatus (
      totalAmount: number,
      outstandingAmount: number
    ): InvoiceStatusType {
      if (outstandingAmount < 0) return InvoiceStatusEnum.Overpaid
      if (outstandingAmount === 0) return InvoiceStatusEnum.Paid
      if (outstandingAmount === totalAmount) return InvoiceStatusEnum.Unpaid
      return InvoiceStatusEnum.PartiallyPaid
    },

    async calculateInvoiceTotal (
      items: InvoiceItemBody[],
      taxRate: number = DEFAULT_TAX_RATE
    ): Promise<InvoiceTotals> {
      if (!Array.isArray(items)) {
        throw new BillingError(
          BillingErrorCode.InvalidItems,
          'items must be an array'
        )
      }
      assertValidTaxRate(taxRate)

      let subtotalCents = 0
      let taxCents = 0

      const computed: InvoiceItem[] = items.map((item, index) => {
        const label = `items[${index}]`

        if (
          typeof item?.description !== 'string' ||
          item.description.trim() === ''
        ) {
          throw new BillingError(
            BillingErrorCode.InvalidItems,
            `${label}.description is required`
          )
        }
        if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) {
          throw new BillingError(
            BillingErrorCode.InvalidQuantity,
            `${label}.quantity must be a positive integer`
          )
        }

        const unitPriceCents = toCents(item.unitPrice, `${label}.unitPrice`)
        const lineCents = item.quantity * unitPriceCents
        assertWithinLimit(lineCents, `${label} line total`)

        const lineTaxCents = applyRate(lineCents, taxRate)

        subtotalCents += lineCents
        taxCents += lineTaxCents

        return {
          id: item.id ?? newId(),
          description: item.description.trim(),
          quantity: item.quantity,
          unitPrice: fromCents(unitPriceCents),
          lineTotal: fromCents(lineCents),
          taxRate,
          taxAmount: fromCents(lineTaxCents)
        }
      })

      const totalCents = subtotalCents + taxCents
      assertWithinLimit(totalCents, 'invoice total')

      return {
        items: computed,
        subtotal: fromCents(subtotalCents),
        totalTax: fromCents(taxCents),
        totalAmount: fromCents(totalCents)
      }
    },

    async createInvoice (
      items: InvoiceItemBody[],
      taxRate: number = DEFAULT_TAX_RATE,
      invoiceDate = new Date()
    ): Promise<Invoice & { subtotal: number }> {
      if (!Array.isArray(items) || items.length === 0) {
        throw new BillingError(
          BillingErrorCode.InvalidItems,
          'an invoice needs at least one item'
        )
      }

      const totals = await this.calculateInvoiceTotal(items, taxRate)
      const totalCents = cents(totals.totalAmount)

      return {
        id: newId(),
        invoiceNumber: newInvoiceNumber(invoiceDate),
        invoiceDate: invoiceDate.toISOString(),
        items: totals.items,
        subtotal: totals.subtotal,
        totalAmount: totals.totalAmount,
        totalTax: totals.totalTax,
        outstandingAmount: totals.totalAmount,
        status: this.getInvoiceStatus(totalCents, totalCents)
      }
    },

    rowToInvoice (row: InvoiceRow, items: InvoiceItemRow[]): Invoice {
      return {
        id: row.id,
        invoiceNumber: row.invoice_number,
        invoiceDate: String(row.invoice_date),
        items: items.map((item) => ({
          id: item.id,
          description: item.description,
          quantity: item.quantity,
          unitPrice: fromCents(Number(item.unit_price_cents)),
          lineTotal: fromCents(Number(item.line_total_cents)),
          taxRate: Number(item.tax_rate),
          taxAmount: fromCents(Number(item.tax_amount_cents))
        })),
        totalAmount: fromCents(Number(row.total_amount_cents)),
        totalTax: fromCents(Number(row.total_tax_cents)),
        outstandingAmount: fromCents(Number(row.outstanding_amount_cents)),
        status: row.status
      }
    },

    async findById (id: string, trx?: Knex, forUpdate = false) {
      const query = (trx ?? knex)<InvoiceRow>('invoices').where({ id }).first()

      const row = await (forUpdate ? query.forUpdate() : query)
      if (!row) return null

      const items = await (trx ?? knex)<InvoiceItemRow>('invoice_items')
        .where({ invoice_id: id })
        .orderBy('position', 'asc')

      return this.rowToInvoice(row, items)
    },

    async create (items: InvoiceItemBody[], taxRate: number) {
      const invoice = await this.createInvoice(items, taxRate)

      await knex('invoices').insert({
        id: invoice.id,
        invoice_number: invoice.invoiceNumber,
        invoice_date: invoice.invoiceDate,
        tax_rate: taxRate,
        total_tax_cents: cents(invoice.totalTax),
        total_amount_cents: cents(invoice.totalAmount),
        outstanding_amount_cents: cents(invoice.outstandingAmount),
        status: invoice.status
      })

      await knex('invoice_items').insert(
        invoice.items.map((item, position) => ({
          id: item.id,
          invoice_id: invoice.id,
          position,
          description: item.description,
          quantity: item.quantity,
          unit_price_cents: cents(item.unitPrice),
          line_total_cents: cents(item.lineTotal),
          tax_rate: item.taxRate,
          tax_amount_cents: cents(item.taxAmount)
        }))
      )

      return invoice
    },

    createStream () {
      return knex.select('*').from('invoices').stream()
    }
  }
}

export default fp(
  function (fastify) {
    fastify.decorate('invoicesRepository', createRepository(fastify))
  },
  {
    name: 'invoices-repository',
    dependencies: ['knex']
  }
)
