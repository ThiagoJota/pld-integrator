import { prisma } from '../services/prisma'
import { RoutingMode } from '../db-enums'
import { computeNextRun } from '../services/scheduler'
import { TENANTS, VIEWS, INTEGRATIONS, SCHEDULES, EXECUTIONS } from './seedData'

interface SeedCounts {
  tenants: number
  views: number
  integrations: number
  schedules: number
  executions: number
}

/**
 * Aplica os inserts de desenvolvimento de forma idempotente.
 * Config (tenants/views/integrações/agendamentos): upsert.
 * Histórico (execuções): semeado apenas se a tabela estiver vazia.
 * Chamado no boot quando NODE_ENV=development e pelo `npm run db:seed`.
 */
export async function seedDatabase(): Promise<SeedCounts> {
  const tenantByName = new Map<string, string>()

  for (const t of TENANTS) {
    const tenant = await prisma.tenant.upsert({ where: { name: t.name }, update: {}, create: t })
    tenantByName.set(t.name, tenant.id)
  }

  for (const v of VIEWS) {
    await prisma.view.upsert({
      where: { baseName: v.baseName },
      update: { name: v.name, recordType: v.recordType },
      create: {
        name: v.name,
        baseName: v.baseName,
        recordType: v.recordType,
        description: `View ${v.recordType.toLowerCase()} do eGuardian`,
        active: true,
      },
    })
  }

  let integrations = 0
  for (const i of INTEGRATIONS) {
    const view = await prisma.view.findUnique({ where: { baseName: i.viewBaseName } })
    if (!view) continue

    const tenantId = i.routingMode === RoutingMode.FIXED && i.tenantName ? tenantByName.get(i.tenantName) ?? null : null

    await prisma.fileIntegration.upsert({
      where: { viewId_suffix: { viewId: view.id, suffix: i.suffix } },
      update: { routingMode: i.routingMode, tenantId, description: i.description },
      create: {
        viewId: view.id,
        suffix: i.suffix,
        routingMode: i.routingMode,
        tenantId,
        description: i.description,
        active: true,
      },
    })
    integrations++
  }

  const schedules = await seedSchedules(tenantByName)
  const executions = await seedExecutions(tenantByName)

  return { tenants: TENANTS.length, views: VIEWS.length, integrations, schedules, executions }
}

/** Agendamentos — semeados apenas quando ainda não há nenhum. */
async function seedSchedules(tenantByName: Map<string, string>): Promise<number> {
  if ((await prisma.schedule.count()) > 0) return 0

  for (const s of SCHEDULES) {
    await prisma.schedule.create({
      data: {
        name: s.name,
        cronExpression: s.cronExpression,
        timezone: s.timezone,
        tenantId: s.tenantName ? tenantByName.get(s.tenantName) ?? null : null,
        active: s.active,
        nextRunAt: s.active ? computeNextRun(s.cronExpression, s.timezone) : null,
      },
    })
  }
  return SCHEDULES.length
}

/** Execuções de exemplo (histórico) — semeadas apenas quando ainda não há nenhuma. */
async function seedExecutions(tenantByName: Map<string, string>): Promise<number> {
  if ((await prisma.execution.count()) > 0) return 0

  const now = Date.now()

  for (const e of EXECUTIONS) {
    const startedAt = new Date(now - e.startedHoursAgo * 3600_000)
    const finishedAt = new Date(startedAt.getTime() + e.durationSec * 1000)

    const execution = await prisma.execution.create({
      data: {
        triggeredBy: e.triggeredBy,
        tenantId: e.tenantName ? tenantByName.get(e.tenantName) ?? null : null,
        status: e.status,
        startedAt,
        finishedAt,
        errorMessage: e.errorMessage ?? null,
      },
    })

    for (const f of e.files) {
      const view = await prisma.view.findUnique({ where: { baseName: f.viewBaseName } })
      if (!view) continue
      const integration = await prisma.fileIntegration.findUnique({
        where: { viewId_suffix: { viewId: view.id, suffix: f.suffix } },
      })
      if (!integration) continue

      await prisma.executionFile.create({
        data: {
          executionId: execution.id,
          integrationId: integration.id,
          s3Key: `eguardian/views/${f.viewBaseName}_${f.referenceDate.replace(/-/g, '')}_${f.productName}.txt`,
          productName: f.productName,
          referenceDate: f.referenceDate,
          status: f.status,
          errorMessage: f.errorMessage ?? null,
          transferredAt: f.status === 'SUCCESS' ? finishedAt : null,
          fileSize: f.fileSizeKb ? BigInt(f.fileSizeKb * 1024) : null,
        },
      })
    }
  }
  return EXECUTIONS.length
}
