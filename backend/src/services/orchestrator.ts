import { TriggerType, ExecutionStatus, FileStatus, RoutingMode } from '../db-enums'
import type { Tenant } from '@prisma/client'
import path from 'path'
import { prisma } from './prisma'
import { env } from '../config/env'
import { listKeysUnderPrefix, getS3ObjectStream } from './s3'
import { transferFileToTenant } from './sftp'
import { parseFileName } from './fileNaming'

interface RunOptions {
  triggeredBy: TriggerType
  tenantId?: string
  integrationIds?: string[]
}

export async function runTransfer(options: RunOptions): Promise<string> {
  const { triggeredBy, tenantId, integrationIds } = options

  const execution = await prisma.execution.create({
    data: { triggeredBy, tenantId, status: ExecutionStatus.RUNNING },
  })

  setImmediate(() => processExecution(execution.id, tenantId, integrationIds).catch(console.error))

  return execution.id
}

/**
 * Estratégia de identificação:
 * 1. Lista os arquivos no S3 sob o prefixo configurado.
 * 2. Decompõe o nome ({view.baseName}_{YYYYMMDD}_{suffix}.txt).
 * 3. Casa com uma integração ativa: view.baseName + suffix.
 * 4. Resolve o tenant (fixo ou pelo token SCD/SUB) e transfere por SFTP.
 */
async function processExecution(
  executionId: string,
  tenantId?: string,
  integrationIds?: string[]
): Promise<void> {
  let hasError = false
  let hasSuccess = false

  try {
    const integrations = await prisma.fileIntegration.findMany({
      where: {
        active: true,
        ...(integrationIds?.length && { id: { in: integrationIds } }),
      },
      include: { view: true, tenant: true },
    })

    // Index "baseName|suffix" -> integração
    const byKey = new Map(integrations.map((i) => [`${i.view.baseName}|${i.suffix}`, i]))

    // Tenants ativos por nome (SCD/SUB) para roteamento por nome de arquivo.
    const activeTenants = await prisma.tenant.findMany({ where: { active: true } })
    const tenantByName = new Map(activeTenants.map((t) => [t.name, t]))

    const keys = await listKeysUnderPrefix(env.S3_VIEWS_PREFIX)

    for (const s3Key of keys) {
      const fileName = path.basename(s3Key)
      const parsed = parseFileName(fileName)
      if (!parsed.valid) continue

      const integration = byKey.get(`${parsed.baseName}|${parsed.product}`)
      if (!integration) continue // sem integração cadastrada para esta view+sufixo

      const tenant = resolveTenant(integration, parsed.tenantToken, tenantByName)
      if (!tenant || (tenantId && tenant.id !== tenantId)) continue

      try {
        const { stream, size } = await getS3ObjectStream(s3Key)
        await transferFileToTenant(tenant, stream, fileName)

        await prisma.executionFile.create({
          data: {
            executionId,
            integrationId: integration.id,
            s3Key,
            productName: parsed.product,
            referenceDate: parsed.isoDate,
            status: FileStatus.SUCCESS,
            transferredAt: new Date(),
            fileSize: BigInt(size),
          },
        })
        hasSuccess = true
      } catch (err) {
        await prisma.executionFile.create({
          data: {
            executionId,
            integrationId: integration.id,
            s3Key,
            productName: parsed.product,
            referenceDate: parsed.isoDate,
            status: FileStatus.ERROR,
            errorMessage: String(err),
          },
        })
        hasError = true
      }
    }

    const finalStatus =
      hasError && !hasSuccess
        ? ExecutionStatus.ERROR
        : hasError
        ? ExecutionStatus.PARTIAL
        : ExecutionStatus.SUCCESS

    await prisma.execution.update({
      where: { id: executionId },
      data: { status: finalStatus, finishedAt: new Date() },
    })
  } catch (err) {
    await prisma.execution.update({
      where: { id: executionId },
      data: { status: ExecutionStatus.ERROR, finishedAt: new Date(), errorMessage: String(err) },
    })
  }
}

/**
 * Resolve o tenant de destino de um arquivo:
 * - BY_FILENAME: usa o token SCD/SUB do nome (arquivo enviado a ambos os tenants)
 * - FIXED:       usa o tenant fixo da integração
 * Retorna null quando não há destino determinável ou o tenant está inativo.
 */
function resolveTenant(
  integration: { routingMode: string; tenant: Tenant | null },
  tenantToken: string | null,
  tenantByName: Map<string, Tenant>
): Tenant | null {
  if (integration.routingMode === RoutingMode.BY_FILENAME) {
    if (!tenantToken) return null
    return tenantByName.get(tenantToken) ?? null
  }
  return integration.tenant && integration.tenant.active ? integration.tenant : null
}
