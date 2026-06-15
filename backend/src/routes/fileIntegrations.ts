import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../services/prisma'
import { RoutingMode } from '../db-enums'
import { parseFileName } from '../services/fileNaming'

/**
 * Integrações de arquivo: cada registro é um arquivo concreto a ser levado
 * ao eGuardian. Liga uma view do catálogo a um sufixo e a um roteamento.
 * Nome esperado: {view.baseName}_{YYYYMMDD}_{suffix}.txt
 */
const integrationBodySchema = z.object({
  viewId: z.string().min(1),
  suffix: z.string().min(1),
  routingMode: z.nativeEnum(RoutingMode).default(RoutingMode.FIXED),
  tenantId: z.string().nullable().optional(),
  description: z.string().optional(),
  active: z.boolean().default(true),
})

const identifySchema = z.object({ fileName: z.string().min(1) })

export async function fileIntegrationRoutes(app: FastifyInstance) {
  app.get('/integrations', async (req) => {
    const { viewId, tenantId, active } = req.query as Record<string, string>
    return prisma.fileIntegration.findMany({
      where: {
        ...(viewId && { viewId }),
        ...(tenantId && { tenantId }),
        ...(active !== undefined && { active: active === 'true' }),
      },
      include: { view: true, tenant: true },
      orderBy: { createdAt: 'desc' },
    })
  })

  app.get('/integrations/:id', async (req, reply) => {
    const { id } = req.params as { id: string }
    const integration = await prisma.fileIntegration.findUnique({
      where: { id },
      include: {
        view: true,
        tenant: true,
        executionFiles: { orderBy: { transferredAt: 'desc' }, take: 10, include: { execution: true } },
      },
    })
    if (!integration) return reply.status(404).send({ message: 'Integração não encontrada' })
    return integration
  })

  app.post('/integrations', async (req, reply) => {
    const body = integrationBodySchema.parse(req.body)

    const view = await prisma.view.findUnique({ where: { id: body.viewId } })
    if (!view) return reply.status(400).send({ message: 'View do catálogo não encontrada' })

    if (body.routingMode === RoutingMode.FIXED && body.tenantId) {
      const tenant = await prisma.tenant.findUnique({ where: { id: body.tenantId } })
      if (!tenant) return reply.status(400).send({ message: 'Tenant não encontrado' })
    }

    const dup = await prisma.fileIntegration.findUnique({
      where: { viewId_suffix: { viewId: body.viewId, suffix: body.suffix } },
    })
    if (dup) return reply.status(409).send({ message: `Já existe integração para esta view com o sufixo "${body.suffix}"` })

    const integration = await prisma.fileIntegration.create({
      data: { ...body, tenantId: body.routingMode === RoutingMode.BY_FILENAME ? null : body.tenantId ?? null },
      include: { view: true, tenant: true },
    })
    return reply.status(201).send(integration)
  })

  app.put('/integrations/:id', async (req, reply) => {
    const { id } = req.params as { id: string }
    const body = integrationBodySchema.parse(req.body)

    const view = await prisma.view.findUnique({ where: { id: body.viewId } })
    if (!view) return reply.status(400).send({ message: 'View do catálogo não encontrada' })

    // Conflito com OUTRA integração da mesma view + sufixo.
    const conflict = await prisma.fileIntegration.findUnique({
      where: { viewId_suffix: { viewId: body.viewId, suffix: body.suffix } },
    })
    if (conflict && conflict.id !== id) {
      return reply
        .status(409)
        .send({ message: `Já existe outra integração para esta view com o sufixo "${body.suffix}"` })
    }

    const integration = await prisma.fileIntegration.update({
      where: { id },
      data: { ...body, tenantId: body.routingMode === RoutingMode.BY_FILENAME ? null : body.tenantId ?? null },
      include: { view: true, tenant: true },
    })
    return integration
  })

  app.patch('/integrations/:id/toggle', async (req, reply) => {
    const { id } = req.params as { id: string }
    const integration = await prisma.fileIntegration.findUnique({ where: { id } })
    if (!integration) return reply.status(404).send({ message: 'Integração não encontrada' })
    return prisma.fileIntegration.update({
      where: { id },
      data: { active: !integration.active },
      include: { view: true, tenant: true },
    })
  })

  app.delete('/integrations/:id', async (req, reply) => {
    const { id } = req.params as { id: string }
    await prisma.fileIntegration.delete({ where: { id } })
    return reply.status(204).send()
  })

  /**
   * Identifica um arquivo: decompõe o nome e casa com uma integração cadastrada
   * (view.baseName + suffix), resolvendo o tenant conforme o roteamento.
   */
  app.post('/integrations/identify', async (req, reply) => {
    const { fileName } = identifySchema.parse(req.body)
    const parsed = parseFileName(fileName)

    if (!parsed.valid) {
      return reply.send({ parsed, matchedView: null, matchedIntegration: null, routedTenant: null, willTransfer: false })
    }

    const view = await prisma.view.findUnique({ where: { baseName: parsed.baseName } })
    if (!view) {
      return reply.send({ parsed, matchedView: null, matchedIntegration: null, routedTenant: null, willTransfer: false })
    }

    const integration = await prisma.fileIntegration.findUnique({
      where: { viewId_suffix: { viewId: view.id, suffix: parsed.product } },
      include: { view: true, tenant: true },
    })

    let routedTenant = null
    if (integration) {
      if (integration.routingMode === RoutingMode.BY_FILENAME) {
        routedTenant = parsed.tenantToken
          ? await prisma.tenant.findUnique({ where: { name: parsed.tenantToken } })
          : null
      } else {
        routedTenant = integration.tenant
      }
    }

    return reply.send({
      parsed,
      matchedView: view,
      matchedIntegration: integration,
      routedTenant,
      willTransfer: Boolean(integration?.active && routedTenant?.active),
    })
  })
}
