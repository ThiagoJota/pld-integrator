import cron, { ScheduledTask } from 'node-cron'
import parser from 'cron-parser'
import { TriggerType } from '../db-enums'
import { prisma } from './prisma'
import { runTransfer } from './orchestrator'

/**
 * Scheduler in-process baseado em node-cron.
 * Mantém um registro de tasks ativas e recarrega a partir do banco
 * sempre que um agendamento é criado/editado/removido pela UI.
 *
 * Obs: roda no processo do backend (ECS Fargate long-running).
 * Em deploy serverless, substituir por EventBridge apontando para o /executions/trigger.
 */
const tasks = new Map<string, ScheduledTask>()

export function computeNextRun(cronExpression: string, timezone: string): Date | null {
  try {
    const interval = parser.parseExpression(cronExpression, { tz: timezone })
    return interval.next().toDate()
  } catch {
    return null
  }
}

export function isValidCron(expression: string): boolean {
  return cron.validate(expression)
}

async function registerTask(scheduleId: string, cronExpression: string, timezone: string, tenantId?: string | null) {
  stopTask(scheduleId)

  const task = cron.schedule(
    cronExpression,
    async () => {
      try {
        await runTransfer({ triggeredBy: TriggerType.CRON, tenantId: tenantId ?? undefined })
        await prisma.schedule.update({
          where: { id: scheduleId },
          data: {
            lastRunAt: new Date(),
            nextRunAt: computeNextRun(cronExpression, timezone),
          },
        })
      } catch (err) {
        console.error(`[scheduler] schedule ${scheduleId} failed:`, err)
      }
    },
    { timezone }
  )

  tasks.set(scheduleId, task)
}

export function stopTask(scheduleId: string) {
  const existing = tasks.get(scheduleId)
  if (existing) {
    existing.stop()
    tasks.delete(scheduleId)
  }
}

/** Recarrega todos os agendamentos ativos do banco. Idempotente. */
export async function reloadSchedules() {
  for (const id of tasks.keys()) stopTask(id)

  const schedules = await prisma.schedule.findMany({ where: { active: true } })
  for (const s of schedules) {
    if (isValidCron(s.cronExpression)) {
      await registerTask(s.id, s.cronExpression, s.timezone, s.tenantId)
    } else {
      console.warn(`[scheduler] cron inválido em schedule ${s.id}: ${s.cronExpression}`)
    }
  }

  console.log(`[scheduler] ${tasks.size} agendamento(s) ativo(s) carregado(s)`)
}

export function activeTaskCount(): number {
  return tasks.size
}
