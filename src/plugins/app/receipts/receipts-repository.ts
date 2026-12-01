import { FastifyInstance } from 'fastify'
import fp from 'fastify-plugin'
import { cents, fromCents, newId, newReceiptNumber } from '../../../helper.js'
import { BillingError, BillingErrorCode } from '../../../schemas/errors.js'
import { Invoice } from '../../../schemas/invoices.js'
import { Payment, PaymentStatusEnum } from '../../../schemas/payments.js'
import {
  Receipt,
  ReceiptItem,
  ReceiptItemRow,
  ReceiptRow
} from '../../../schemas/receipts.js'

declare module 'fastify' {
  export interface FastifyInstance {
    receiptsRepository: ReturnType<typeof createRepository>
  }
}

function createRepository (fastify: FastifyInstance) {
  const { knex } = fastify

  return {
    async generateReceipt (
      payment: Payment,
      invoice: Invoice,
      receiptDate = new Date()
    ): Promise<Receipt> {
      if (payment.invoiceId !== invoice.id) {
        throw new BillingError(
          BillingErrorCode.InvoiceMismatch,
          'payment does not belong to this invoice'
        )
      }
      if (payment.status !== PaymentStatusEnum.Completed) {
        throw new BillingError(
          BillingErrorCode.PaymentNotCompleted,
          'receipts can only be issued for completed payments'
        )
      }

      const totalCents = cents(invoice.totalAmount)
      const outstandingCents = cents(invoice.outstandingAmount)
      const amountCents = cents(payment.amount)
      const paidBeforeCents = totalCents - outstandingCents - amountCents

      if (paidBeforeCents < 0) {
        throw new BillingError(
          BillingErrorCode.InvoiceMismatch,
          'invoice balance does not reflect this payment; pass the invoice returned by processPayment'
        )
      }

      const lines =
        invoice.items.length > 0
          ? invoice.items.map((item) => ({
            id: item.id as string | null,
            description: item.description,
            dueCents: cents(item.lineTotal) + cents(item.taxAmount)
          }))
          : [{ id: null, description: 'Invoice balance', dueCents: totalCents }]

      let alreadyPaid = paidBeforeCents
      let toAllocate = amountCents
      const receiptItems: ReceiptItem[] = []

      for (const line of lines) {
        const coveredBefore = Math.min(line.dueCents, alreadyPaid)
        alreadyPaid -= coveredBefore

        const open = line.dueCents - coveredBefore
        const applied = Math.min(open, toAllocate)
        toAllocate -= applied

        if (applied > 0) {
          receiptItems.push({
            invoiceItemId: line.id,
            description: line.description,
            amountApplied: fromCents(applied),
            remainingOnItem: fromCents(open - applied)
          })
        }
      }

      if (toAllocate > 0) {
        receiptItems.push({
          invoiceItemId: null,
          description: 'Overpayment credit',
          amountApplied: fromCents(toAllocate),
          remainingOnItem: 0
        })
      }

      return {
        id: newId(),
        paymentId: payment.id,
        receiptNumber: newReceiptNumber(receiptDate),
        receiptDate: receiptDate.toISOString(),
        totalPaid: fromCents(paidBeforeCents + amountCents),
        remainingBalance: fromCents(outstandingCents),
        items: receiptItems
      }
    },

    rowToReceipt (row: ReceiptRow, items: ReceiptItemRow[]): Receipt {
      return {
        id: row.id,
        paymentId: row.payment_id,
        receiptNumber: row.receipt_number,
        receiptDate: String(row.receipt_date),
        totalPaid: fromCents(Number(row.total_paid_cents)),
        remainingBalance: fromCents(Number(row.remaining_balance_cents)),
        items: items.map((item) => ({
          invoiceItemId: item.invoice_item_id,
          description: item.description,
          amountApplied: fromCents(Number(item.amount_applied_cents)),
          remainingOnItem: fromCents(Number(item.remaining_on_item_cents))
        }))
      }
    },

    async findById (id: string) {
      const row = await knex<ReceiptRow>('receipts').where({ id }).first()
      if (!row) return null

      const items = await knex<ReceiptItemRow>('receipt_items')
        .where({ receipt_id: id })
        .orderBy('position', 'asc')

      return this.rowToReceipt(row, items)
    },

    createStream () {
      return knex.select('*').from('receipts').stream()
    }
  }
}

export default fp(
  function (fastify) {
    fastify.decorate('receiptsRepository', createRepository(fastify))
  },
  {
    name: 'receipts-repository',
    dependencies: ['knex']
  }
)
