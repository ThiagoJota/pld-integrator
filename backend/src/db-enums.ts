/**
 * Constantes equivalentes aos enums do Prisma.
 * No schema SQLite (local) as colunas são String; este módulo mantém os mesmos
 * valores que o Prisma geraria no schema Postgres (prisma/schema.postgres.prisma),
 * então o código importa daqui e funciona em ambos os ambientes.
 */

export const TenantName = { SCD: 'SCD', SUB: 'SUB' } as const
export type TenantName = (typeof TenantName)[keyof typeof TenantName]

export const ExecutionStatus = {
  RUNNING: 'RUNNING',
  SUCCESS: 'SUCCESS',
  PARTIAL: 'PARTIAL',
  ERROR: 'ERROR',
} as const
export type ExecutionStatus = (typeof ExecutionStatus)[keyof typeof ExecutionStatus]

export const FileStatus = {
  SUCCESS: 'SUCCESS',
  ERROR: 'ERROR',
  SKIPPED: 'SKIPPED',
} as const
export type FileStatus = (typeof FileStatus)[keyof typeof FileStatus]

export const TriggerType = {
  CRON: 'CRON',
  MANUAL: 'MANUAL',
  S3_EVENT: 'S3_EVENT',
} as const
export type TriggerType = (typeof TriggerType)[keyof typeof TriggerType]

export const RecordType = {
  CADASTRAL: 'CADASTRAL',
  TRANSACIONAL: 'TRANSACIONAL',
} as const
export type RecordType = (typeof RecordType)[keyof typeof RecordType]

/**
 * Como o tenant de destino é decidido:
 * - FIXED: usa o tenant atribuído à view (view.tenantId)
 * - BY_FILENAME: o token SCD/SUB no nome do arquivo determina o destino
 *   (para views enviadas a ambos os tenants, ex: CLIENTE_AUX, FONTE_RENDA)
 */
export const RoutingMode = {
  FIXED: 'FIXED',
  BY_FILENAME: 'BY_FILENAME',
} as const
export type RoutingMode = (typeof RoutingMode)[keyof typeof RoutingMode]
