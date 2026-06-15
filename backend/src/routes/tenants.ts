import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../services/prisma'
import { TenantName } from '../db-enums'
import { testSftpConnection } from '../services/sftp'

const tenantBodySchema = z.object({
  label: z.string().min(1),
  sftpHost: z.string().min(1),
  sftpPort: z.number().int().min(1).max(65535).default(22),
  sftpUser: z.string().min(1),
  sftpSecretArn: z.string().min(1),
  sftpRemotePath: z.string().min(1),
  active: z.boolean().default(true),
})

const testConnectionSchema = z.object({
  sftpHost: z.string().min(1),
  sftpPort: z.number().int().min(1).max(65535).default(22),
  sftpUser: z.string().min(1),
  sftpSecretArn: z.string().min(1),
  sftpRemotePath: z.string().min(1),
})

const tenantCreateSchema = tenantBodySchema.extend({
  name: z.nativeEnum(TenantName),
})

export async function tenantRoutes(app: FastifyInstance) {
  app.get('/tenants', async () => {
    return prisma.tenant.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { integrations: true } } },
    })
  })

  // Testa a conexão SFTP com os dados informados (sem precisar salvar o tenant).
  app.post('/tenants/test-connection', async (req) => {
    const body = testConnectionSchema.parse(req.body)
    return testSftpConnection(body)
  })

  app.post('/tenants', async (req, reply) => {
    const body = tenantCreateSchema.parse(req.body)

    const existing = await prisma.tenant.findUnique({ where: { name: body.name } })
    if (existing) {
      return reply.status(409).send({ message: `Tenant ${body.name} já cadastrado` })
    }

    const tenant = await prisma.tenant.create({ data: body })
    return reply.status(201).send(tenant)
  })

  app.get('/tenants/:id', async (req, reply) => {
    const { id } = req.params as { id: string }
    const tenant = await prisma.tenant.findUnique({ where: { id }, include: { _count: { select: { integrations: true } } } })
    if (!tenant) return reply.status(404).send({ message: 'Tenant not found' })
    return tenant
  })

  app.put('/tenants/:id', async (req, reply) => {
    const { id } = req.params as { id: string }
    const body = tenantBodySchema.parse(req.body)

    const tenant = await prisma.tenant.update({ where: { id }, data: body })
    return tenant
  })

  app.patch('/tenants/:id/toggle', async (req, reply) => {
    const { id } = req.params as { id: string }
    const tenant = await prisma.tenant.findUnique({ where: { id } })
    if (!tenant) return reply.status(404).send({ message: 'Tenant not found' })

    return prisma.tenant.update({ where: { id }, data: { active: !tenant.active } })
  })
}
