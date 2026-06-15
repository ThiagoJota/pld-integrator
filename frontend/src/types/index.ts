export type TenantName = 'SCD' | 'SUB'
export type ExecutionStatus = 'RUNNING' | 'SUCCESS' | 'PARTIAL' | 'ERROR'
export type FileStatus = 'SUCCESS' | 'ERROR' | 'SKIPPED'
export type TriggerType = 'CRON' | 'MANUAL' | 'S3_EVENT'
export type RecordType = 'CADASTRAL' | 'TRANSACIONAL'
export type RoutingMode = 'FIXED' | 'BY_FILENAME'

export interface Tenant {
  id: string
  name: TenantName
  label: string
  sftpHost: string
  sftpPort: number
  sftpUser: string
  sftpSecretArn: string
  sftpRemotePath: string
  active: boolean
  createdAt: string
  updatedAt: string
  _count?: { integrations: number }
}

// Catálogo de views do eGuardian (referência, enriquecível)
export interface View {
  id: string
  name: string
  baseName: string
  recordType: RecordType
  description?: string
  active: boolean
  createdAt: string
  updatedAt: string
  _count?: { integrations: number }
}

// Arquivo concreto a integrar: view do catálogo + sufixo + roteamento
export interface FileIntegration {
  id: string
  viewId: string
  view: View
  suffix: string
  routingMode: RoutingMode
  tenantId?: string | null
  tenant?: Tenant | null
  description?: string
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface ParsedFileName {
  raw: string
  baseName: string
  date: string
  isoDate: string | null
  product: string
  tenantToken: 'SCD' | 'SUB' | null
  valid: boolean
  error?: string
}

export interface IdentifyResult {
  parsed: ParsedFileName
  matchedView: View | null
  matchedIntegration: FileIntegration | null
  routedTenant: Tenant | null
  willTransfer?: boolean
}

export interface ExecutionFile {
  id: string
  executionId: string
  integrationId: string
  integration: FileIntegration
  s3Key: string
  productName?: string | null
  referenceDate?: string | null
  status: FileStatus
  errorMessage?: string
  transferredAt?: string
  fileSize?: number
}

export interface Execution {
  id: string
  triggeredBy: TriggerType
  tenantId?: string
  tenant?: Tenant
  status: ExecutionStatus
  startedAt: string
  finishedAt?: string
  errorMessage?: string
  files?: ExecutionFile[]
  _count?: { files: number }
}

export interface Schedule {
  id: string
  name: string
  cronExpression: string
  timezone: string
  tenantId?: string | null
  tenant?: Tenant | null
  active: boolean
  lastRunAt?: string | null
  nextRunAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface PaginatedResponse<T> {
  total: number
  page: number
  limit: number
  data: T[]
}

export interface StatsSummary {
  total: number
  byStatus: { status: ExecutionStatus; _count: number }[]
  recentErrors: Execution[]
}
