import { FastifyInstance } from 'fastify'
import fp from 'fastify-plugin'
import {
  cents,
  fromCents,
  isDuplicateEntry,
  newId,
  newPaymentReference,
  toCents
} from '../../../helper.js'
import { BillingError, BillingErrorCode } from '../../../schemas/errors.js'
import { Invoice } from '../../../schemas/invoices.js'
import {
  Payment,
  PAYMENT_METHODS,
  PaymentMethodType,
  PaymentResult,
  PaymentRow,
  PaymentStatusEnum
} from '../../../schemas/payments.js'

declare module 'fastify' {
  export interface FastifyInstance {
    paymentsRepository: ReturnType<typeof createRepository>
  }
}

function createRepository (fastify: FastifyInstance) {
  const { knex, invoicesRepository, receiptsRepository } = fastify

  return {
    async processPayment (
      invoice: Invoice,
      paymentAmount: number,
      paymentMethod: PaymentMethodType
    ): Promise<PaymentResult> {
      try {
        if (!PAYMENT_METHODS.includes(paymentMethod)) {
          throw new BillingError(
            BillingErrorCode.InvalidPaymentMethod,
            `paymentMethod must be one of: ${PAYMENT_METHODS.join(', ')}`
          )
        }

        const amountCents = toCents(paymentAmount, 'paymentAmount', {
          allowZero: false
        })
        const totalCents = cents(invoice.totalAmount)
        const outstandingCents = cents(invoice.outstandingAmount)

        if (outstandingCents <= 0) {
          throw new BillingError(
            BillingErrorCode.InvoiceSettled,
            `Invoice ${invoice.invoiceNumber} has no outstanding balance`
          )
        }

        const paymentDate = new Date()
        const newOutstandingCents = outstandingCents - amountCents

        const payment: Payment = {
          id: newId(),
          invoiceId: invoice.id,
          paymentMethod,
          amount: fromCents(amountCents),
          paymentDate: paymentDate.toISOString(),
          referenceNumber: newPaymentReference(paymentDate),
          status: PaymentStatusEnum.Completed
        }

        return {
          success: true,
          payment,
          invoice: {
            ...invoice,
            outstandingAmount: fromCents(newOutstandingCents),
            status: invoicesRepository.getInvoiceStatus(
              totalCents,
              newOutstandingCents
            )
          }
        }
      } catch (err) {
        if (err instanceof BillingError) {
          return {
            success: false,
            error: { code: err.code, message: err.message },
            invoice
          }
        }
        throw err
      }
    },

    rowToPayment (row: PaymentRow): Payment {
      return {
        id: row.id,
        invoiceId: row.invoice_id,
        paymentMethod: row.payment_method,
        amount: fromCents(Number(row.amount_cents)),
        paymentDate: String(row.payment_date),
        referenceNumber: row.reference_number,
        status: row.status
      }
    },

    async listPayments (invoiceId: string) {
      const rows = await knex<PaymentRow>('payments')
        .where({ invoice_id: invoiceId })
        .orderBy([
          { column: 'payment_date', order: 'asc' },
          { column: 'reference_number', order: 'asc' }
        ])

      return rows.map(this.rowToPayment)
    },

    async recordPayment (input: {
      invoiceId: string
      amount: number
      paymentMethod: PaymentMethodType
      externalReference?: string
    }) {
      try {
        return await knex.transaction(async (trx) => {
          const invoice = await invoicesRepository.findById(
            input.invoiceId,
            trx,
            true
          )
          if (!invoice) {
            throw new BillingError(
              BillingErrorCode.InvoiceNotFound,
              'Invoice not found'
            )
          }

          const result = await this.processPayment(
            invoice,
            input.amount,
            input.paymentMethod
          )
          if (!result.success) {
            throw new BillingError(result.error.code, result.error.message)
          }

          const { payment, invoice: updatedInvoice } = result
          const receipt = await receiptsRepository.generateReceipt(
            payment,
            updatedInvoice
          )

          await trx('payments').insert({
            id: payment.id,
            invoice_id: payment.invoiceId,
            payment_method: payment.paymentMethod,
            amount_cents: cents(payment.amount),
            payment_date: payment.paymentDate,
            reference_number: payment.referenceNumber,
            status: payment.status
          })

          await trx('invoices')
            .where({ id: invoice.id })
            .update({
              outstanding_amount_cents: cents(updatedInvoice.outstandingAmount),
              status: updatedInvoice.status
            })

          await trx('receipts').insert({
            id: receipt.id,
            payment_id: receipt.paymentId,
            receipt_number: receipt.receiptNumber,
            receipt_date: receipt.receiptDate,
            total_paid_cents: cents(receipt.totalPaid),
            remaining_balance_cents: cents(receipt.remainingBalance)
          })

          await trx('receipt_items').insert(
            receipt.items.map((item, position) => ({
              receipt_id: receipt.id,
              position,
              invoice_item_id: item.invoiceItemId,
              description: item.description,
              amount_applied_cents: cents(item.amountApplied),
              remaining_on_item_cents: cents(item.remainingOnItem)
            }))
          )

          return { payment, invoice: updatedInvoice, receipt }
        })
      } catch (err) {
        if (isDuplicateEntry(err)) {
          throw new BillingError(
            BillingErrorCode.DuplicateReference,
            'A payment with this external reference has already been recorded'
          )
        }
        throw err
      }
    },

    createStream () {
      return knex.select('*').from('payments').stream()
    }
  }
}

export default fp(
  function (fastify) {
    fastify.decorate('paymentsRepository', createRepository(fastify))
  },
  {
    name: 'payments-repository',
    dependencies: ['knex']
  }
)
