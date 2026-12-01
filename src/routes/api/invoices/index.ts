import { FastifyPluginAsyncTypebox, Type } from '@fastify/type-provider-typebox'
import { sendBillingError } from '../../../helper.js'
import {
  DEFAULT_TAX_RATE,
  ErrorSchema,
  IdParamsSchema
} from '../../../schemas/000-common.js'
import {
  CreateInvoiceSchema,
  InvoiceSchema
} from '../../../schemas/invoices.js'
import {
  CreatePaymentSchema,
  PaymentResultSchema,
  PaymentSchema
} from '../../../schemas/payments.js'

const plugin: FastifyPluginAsyncTypebox = async (fastify) => {
  const { invoicesRepository, paymentsRepository } = fastify

  fastify.post(
    '/',
    {
      schema: {
        body: CreateInvoiceSchema,
        response: {
          201: Type.Intersect([
            InvoiceSchema,
            Type.Object({ subtotal: Type.Number() })
          ]),
          400: ErrorSchema
        },
        tags: ['Invoices']
      }
    },
    async function (request, reply) {
      const { items, taxRate = DEFAULT_TAX_RATE } = request.body
      try {
        const invoice = await invoicesRepository.createInvoice(items, taxRate)
        return reply.code(201).send(invoice)
      } catch (err) {
        return sendBillingError(reply, err)
      }
    }
  )

  fastify.get(
    '/:id',
    {
      schema: {
        params: IdParamsSchema,
        response: {
          200: InvoiceSchema,
          404: ErrorSchema
        },
        tags: ['Invoices']
      }
    },
    async function (request, reply) {
      const invoice = await invoicesRepository.findById(request.params.id)
      if (!invoice) {
        return reply.notFound('Invoice not found')
      }
      return invoice
    }
  )

  fastify.get(
    '/:id/payments',
    {
      schema: {
        params: IdParamsSchema,
        response: {
          200: Type.Object({ payments: Type.Array(PaymentSchema) }),
          404: ErrorSchema
        },
        tags: ['Invoices']
      }
    },
    async function (request, reply) {
      const invoice = await invoicesRepository.findById(request.params.id)
      if (!invoice) {
        return reply.notFound('Invoice not found')
      }
      return { payments: await paymentsRepository.listPayments(invoice.id) }
    }
  )

  fastify.post(
    '/:id/payments',
    {
      schema: {
        params: IdParamsSchema,
        body: CreatePaymentSchema,
        response: {
          201: PaymentResultSchema,
          400: ErrorSchema,
          404: ErrorSchema,
          409: ErrorSchema
        },
        tags: ['Invoices']
      }
    },
    async function (request, reply) {
      try {
        const result = await paymentsRepository.recordPayment({
          invoiceId: request.params.id,
          ...request.body
        })
        return reply.code(201).send(result)
      } catch (err) {
        return sendBillingError(reply, err)
      }
    }
  )
}

export default plugin
