import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../services/prisma'
import { reloadSchedules, computeNextRun, isValidCron } from '../services/scheduler'

const scheduleBodySchema = z.object({
  name: z.string().min(1),
  cronExpression: z.string().min(1).refine(isValidCron, { message: 'Expressão cron inválida' }),
  timezone: z.string().default('America/Sao_Paulo'),
  tenantId: z.string().nullable().optional(),
  active: z.boolean().default(true),
})

export async function scheduleRoutes(app: FastifyInstance) {
  app.get('/schedules', async () => {
    return prisma.schedule.findMany({
      include: { tenant: true },
      orderBy: { createdAt: 'desc' },
    })
  })

  app.post('/schedules', async (req, reply) => {
    const body = scheduleBodySchema.parse(req.body)

    if (body.tenantId) {
      const tenant = await prisma.tenant.findUnique({ where: { id: body.tenantId } })
      if (!tenant) return reply.status(400).send({ message: 'Tenant não encontrado' })
    }

    const schedule = await prisma.schedule.create({
      data: {
        ...body,
        tenantId: body.tenantId ?? null,
        nextRunAt: computeNextRun(body.cronExpression, body.timezone),
      },
      include: { tenant: true },
    })

    await reloadSchedules()
    return reply.status(201).send(schedule)
  })

  app.put('/schedules/:id', async (req, reply) => {
    const { id } = req.params as { id: string }
    const body = scheduleBodySchema.parse(req.body)

    const schedule = await prisma.schedule.update({
      where: { id },
      data: {
        ...body,
        tenantId: body.tenantId ?? null,
        nextRunAt: computeNextRun(body.cronExpression, body.timezone),
      },
      include: { tenant: true },
    })

    await reloadSchedules()
    return schedule
  })

  app.patch('/schedules/:id/toggle', async (req, reply) => {
    const { id } = req.params as { id: string }
    const schedule = await prisma.schedule.findUnique({ where: { id } })
    if (!schedule) return reply.status(404).send({ message: 'Agendamento não encontrado' })

    const updated = await prisma.schedule.update({
      where: { id },
      data: { active: !schedule.active },
      include: { tenant: true },
    })

    await reloadSchedules()
    return updated
  })

  app.delete('/schedules/:id', async (req, reply) => {
    const { id } = req.params as { id: string }
    await prisma.schedule.delete({ where: { id } })
    await reloadSchedules()
    return reply.status(204).send()
  })
}
