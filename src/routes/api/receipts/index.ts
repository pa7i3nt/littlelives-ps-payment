import { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { ErrorSchema, IdParamsSchema } from '../../../schemas/000-common.js'
import { ReceiptSchema } from '../../../schemas/receipts.js'

const plugin: FastifyPluginAsyncTypebox = async (fastify) => {
  const { receiptsRepository } = fastify

  fastify.get(
    '/:id',
    {
      schema: {
        params: IdParamsSchema,
        response: {
          200: ReceiptSchema,
          404: ErrorSchema
        },
        tags: ['Billing']
      }
    },
    async function (request, reply) {
      const receipt = await receiptsRepository.findById(request.params.id)
      if (!receipt) {
        return reply.notFound('Receipt not found')
      }
      return receipt
    }
  )
}

export default plugin
