import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../services/prisma'
import { RecordType } from '../db-enums'

/**
 * Catálogo de views do eGuardian — apenas enriquece a lista de views
 * reconhecidas. O roteamento e os arquivos concretos ficam em /integrations.
 */
const viewBodySchema = z.object({
  name: z.string().min(1),
  baseName: z.string().min(1),
  recordType: z.nativeEnum(RecordType).default(RecordType.CADASTRAL),
  description: z.string().optional(),
  active: z.boolean().default(true),
})

export async function viewRoutes(app: FastifyInstance) {
  app.get('/views', async (req) => {
    const { recordType, active } = req.query as { recordType?: string; active?: string }
    return prisma.view.findMany({
      where: {
        ...(recordType && { recordType }),
        ...(active !== undefined && { active: active === 'true' }),
      },
      include: { _count: { select: { integrations: true } } },
      orderBy: [{ recordType: 'asc' }, { name: 'asc' }],
    })
  })

  app.get('/views/:id', async (req, reply) => {
    const { id } = req.params as { id: string }
    const view = await prisma.view.findUnique({
      where: { id },
      include: { integrations: { include: { tenant: true } } },
    })
    if (!view) return reply.status(404).send({ message: 'View not found' })
    return view
  })

  app.post('/views', async (req, reply) => {
    const body = viewBodySchema.parse(req.body)

    const existing = await prisma.view.findUnique({ where: { baseName: body.baseName } })
    if (existing) return reply.status(409).send({ message: `Já existe view com baseName ${body.baseName}` })

    const view = await prisma.view.create({ data: body })
    return reply.status(201).send(view)
  })

  app.put('/views/:id', async (req, reply) => {
    const { id } = req.params as { id: string }
    const body = viewBodySchema.parse(req.body)
    const view = await prisma.view.update({ where: { id }, data: body })
    return view
  })

  app.patch('/views/:id/toggle', async (req, reply) => {
    const { id } = req.params as { id: string }
    const view = await prisma.view.findUnique({ where: { id } })
    if (!view) return reply.status(404).send({ message: 'View not found' })
    return prisma.view.update({ where: { id }, data: { active: !view.active } })
  })

  app.delete('/views/:id', async (req, reply) => {
    const { id } = req.params as { id: string }
    const count = await prisma.fileIntegration.count({ where: { viewId: id } })
    if (count > 0) {
      return reply.status(409).send({ message: `View possui ${count} integração(ões) vinculada(s)` })
    }
    await prisma.view.delete({ where: { id } })
    return reply.status(204).send()
  })
}
