import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { TriggerType } from '../db-enums'
import { prisma } from '../services/prisma'
import { runTransfer } from '../services/orchestrator'

const triggerSchema = z.object({
  tenantId: z.string().optional(),
  integrationIds: z.array(z.string()).optional(),
})

export async function executionRoutes(app: FastifyInstance) {
  app.get('/executions', async (req) => {
    const { page = '1', limit = '20', status, tenantId } = req.query as Record<string, string>
    const skip = (Number(page) - 1) * Number(limit)

    const [total, executions] = await prisma.$transaction([
      prisma.execution.count({
        where: {
          ...(status && { status: status as any }),
          ...(tenantId && { tenantId }),
        },
      }),
      prisma.execution.findMany({
        where: {
          ...(status && { status: status as any }),
          ...(tenantId && { tenantId }),
        },
        include: {
          tenant: true,
          _count: { select: { files: true } },
        },
        orderBy: { startedAt: 'desc' },
        skip,
        take: Number(limit),
      }),
    ])

    return { total, page: Number(page), limit: Number(limit), data: executions }
  })

  app.get('/executions/:id', async (req, reply) => {
    const { id } = req.params as { id: string }
    const execution = await prisma.execution.findUnique({
      where: { id },
      include: {
        tenant: true,
        files: {
          include: { integration: { include: { view: true } } },
          orderBy: { transferredAt: 'desc' },
        },
      },
    })
    if (!execution) return reply.status(404).send({ message: 'Execution not found' })
    return execution
  })

  app.post('/executions/trigger', async (req, reply) => {
    const body = triggerSchema.parse(req.body ?? {})

    const executionId = await runTransfer({
      triggeredBy: TriggerType.MANUAL,
      tenantId: body.tenantId,
      integrationIds: body.integrationIds,
    })

    return reply.status(202).send({ executionId, message: 'Transfer started' })
  })

  app.get('/executions/stats/summary', async () => {
    const [total, byStatus, recentErrors] = await prisma.$transaction([
      prisma.execution.count(),
      prisma.execution.groupBy({
        by: ['status'],
        _count: true,
        orderBy: { status: 'asc' },
      }),
      prisma.execution.findMany({
        where: { status: 'ERROR' },
        orderBy: { startedAt: 'desc' },
        take: 5,
        include: { tenant: true },
      }),
    ])

    return { total, byStatus, recentErrors }
  })
}
