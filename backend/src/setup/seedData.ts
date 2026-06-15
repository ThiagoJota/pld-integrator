import { TenantName, RecordType, RoutingMode, TriggerType, ExecutionStatus, FileStatus } from '../db-enums'

/**
 * Dados cadastrados em ambiente de desenvolvimento até o momento.
 * Fonte única usada pelo seed manual (npm run db:seed) e pelo setup
 * automático no boot em desenvolvimento (src/setup/devSeed.ts).
 *
 * Aqui ficam apenas os TENANTS e o CATÁLOGO de views do eGuardian.
 * As integrações de arquivo (view + sufixo + roteamento) são criadas
 * pela usuária na funcionalidade "Integrações".
 */

export interface TenantSeed {
  name: TenantName
  label: string
  sftpHost: string
  sftpPort: number
  sftpUser: string
  sftpSecretArn: string
  sftpRemotePath: string
}

export interface ViewSeed {
  name: string
  baseName: string
  recordType: RecordType
}

export const TENANTS: TenantSeed[] = [
  {
    name: TenantName.SCD,
    label: 'Base SCD',
    sftpHost: 'sftp.eguardian-scd.example.com',
    sftpPort: 22,
    sftpUser: 'scd_user',
    sftpSecretArn: 'arn:aws:secretsmanager:us-east-1:000000000000:secret:eguardian/sftp/scd',
    sftpRemotePath: '/uploads/views',
  },
  {
    name: TenantName.SUB,
    label: 'Base SUB',
    sftpHost: 'sftp.eguardian-sub.example.com',
    sftpPort: 22,
    sftpUser: 'sub_user',
    sftpSecretArn: 'arn:aws:secretsmanager:us-east-1:000000000000:secret:eguardian/sftp/sub',
    sftpRemotePath: '/uploads/views',
  },
]

// baseName segue o exemplo VIEW_INTEG_MOVFIN_AUX_20260615_MANDALA.txt.
// ⚠️ Confirmar contra arquivos reais — editável pela UI.
const PREFIX = 'VIEW_INTEG_'
const base = (name: string) => (name.startsWith('VIEW_') ? name : `${PREFIX}${name}`)

const CADASTRAIS = [
  'CLIENTE_AUX',
  'CLIENTE_CO_TIT',
  'FONTE_RENDA',
  'TITULAR_AUX',
  'TITULAR_RELACIONADOS_AUX',
  'REPRESENTANTES_TITULAR_PLD',
]

const TRANSACIONAIS = [
  'MOVFIN_AUX',
  'CONTA_PAGTO_AUX',
  'ESTABELECIMENTOS_PAGTOS_AUX',
  'ESTABELECIMENTOS_TITULARES_AUX',
  'INSTRUMENTOS_PAGTO_AUX',
  'INTERMEDIARIO_CML_AUX',
  'IP_SALDO_AUX',
  'PRODUTOS_IP_AUX',
  'REVERSAO_AUX',
  'SAQ_DESP_AUX',
  'VIEW_ESTABELECIMENTOS_AUX',
  'VIEW_PAGTOS_APORTES_AUX',
]

export const VIEWS: ViewSeed[] = [
  ...CADASTRAIS.map((name) => ({ name, baseName: base(name), recordType: RecordType.CADASTRAL })),
  ...TRANSACIONAIS.map((name) => ({ name, baseName: base(name), recordType: RecordType.TRANSACIONAL })),
]

/**
 * Integrações de arquivo de exemplo (ambiente de desenvolvimento).
 * - viewBaseName liga ao catálogo (View.baseName)
 * - tenantName só é usado quando routingMode = FIXED
 * Nome esperado de cada arquivo: {viewBaseName}_{YYYYMMDD}_{suffix}.txt
 */
export interface IntegrationSeed {
  viewBaseName: string
  suffix: string
  routingMode: RoutingMode
  tenantName?: TenantName
  description: string
}

export const INTEGRATIONS: IntegrationSeed[] = [
  // Mesma view (MOVFIN_AUX) com produtos diferentes → tenant fixo SCD
  {
    viewBaseName: base('MOVFIN_AUX'),
    suffix: 'MANDALA',
    routingMode: RoutingMode.FIXED,
    tenantName: TenantName.SCD,
    description: 'Movimentação financeira — produto Mandala',
  },
  {
    viewBaseName: base('MOVFIN_AUX'),
    suffix: 'CONTA_CORRENTE',
    routingMode: RoutingMode.FIXED,
    tenantName: TenantName.SCD,
    description: 'Movimentação financeira — Conta Corrente',
  },
  // Tenant fixo SUB
  {
    viewBaseName: base('CONTA_PAGTO_AUX'),
    suffix: 'MANDALA',
    routingMode: RoutingMode.FIXED,
    tenantName: TenantName.SUB,
    description: 'Conta de pagamento — produto Mandala',
  },
  // Views duais → roteamento pelo token SCD/SUB no nome do arquivo
  {
    viewBaseName: base('CLIENTE_AUX'),
    suffix: 'MANDALA',
    routingMode: RoutingMode.BY_FILENAME,
    description: 'Cadastro de clientes — destino decidido pelo token SCD/SUB',
  },
  {
    viewBaseName: base('CLIENTE_CO_TIT'),
    suffix: 'MANDALA',
    routingMode: RoutingMode.BY_FILENAME,
    description: 'Clientes co-titulares — destino decidido pelo token SCD/SUB',
  },
  {
    viewBaseName: base('FONTE_RENDA'),
    suffix: 'MANDALA',
    routingMode: RoutingMode.BY_FILENAME,
    description: 'Fonte de renda — destino decidido pelo token SCD/SUB',
  },
]

/**
 * Agendamentos de exemplo (ambiente de desenvolvimento).
 * tenantName ausente = roda para todos os tenants.
 */
export interface ScheduleSeed {
  name: string
  cronExpression: string
  timezone: string
  tenantName?: TenantName
  active: boolean
}

export const SCHEDULES: ScheduleSeed[] = [
  {
    name: 'Carga diária PLD — madrugada',
    cronExpression: '0 2 * * *',
    timezone: 'America/Sao_Paulo',
    active: true,
  },
  {
    name: 'Reprocesso a cada 4h (SCD)',
    cronExpression: '0 */4 * * *',
    timezone: 'America/Sao_Paulo',
    tenantName: TenantName.SCD,
    active: true,
  },
  {
    name: 'Janela SUB — dias úteis 19h',
    cronExpression: '0 19 * * 1-5',
    timezone: 'America/Sao_Paulo',
    tenantName: TenantName.SUB,
    active: false,
  },
]

/**
 * Execuções de exemplo (histórico). Datas são relativas ao momento do seed
 * (startedHoursAgo / durationSec). Cada arquivo referencia uma integração
 * via viewBaseName + suffix.
 */
export interface ExecutionFileSeed {
  viewBaseName: string
  suffix: string
  status: FileStatus
  productName: string
  referenceDate: string
  errorMessage?: string
  fileSizeKb?: number
}

export interface ExecutionSeed {
  triggeredBy: TriggerType
  tenantName?: TenantName
  status: ExecutionStatus
  startedHoursAgo: number
  durationSec: number
  errorMessage?: string
  files: ExecutionFileSeed[]
}

export const EXECUTIONS: ExecutionSeed[] = [
  // Sucesso total — disparo manual, MOVFIN_AUX com dois produtos para SCD
  {
    triggeredBy: TriggerType.MANUAL,
    tenantName: TenantName.SCD,
    status: ExecutionStatus.SUCCESS,
    startedHoursAgo: 2,
    durationSec: 47,
    files: [
      { viewBaseName: base('MOVFIN_AUX'), suffix: 'MANDALA', status: FileStatus.SUCCESS, productName: 'MANDALA', referenceDate: '2026-06-15', fileSizeKb: 1240 },
      { viewBaseName: base('MOVFIN_AUX'), suffix: 'CONTA_CORRENTE', status: FileStatus.SUCCESS, productName: 'CONTA_CORRENTE', referenceDate: '2026-06-15', fileSizeKb: 856 },
    ],
  },
  // Parcial — agendado, um sucesso e um erro
  {
    triggeredBy: TriggerType.CRON,
    status: ExecutionStatus.PARTIAL,
    startedHoursAgo: 26,
    durationSec: 63,
    files: [
      { viewBaseName: base('CLIENTE_AUX'), suffix: 'MANDALA', status: FileStatus.SUCCESS, productName: 'MANDALA', referenceDate: '2026-06-14', fileSizeKb: 2310 },
      { viewBaseName: base('CONTA_PAGTO_AUX'), suffix: 'MANDALA', status: FileStatus.ERROR, productName: 'MANDALA', referenceDate: '2026-06-14', errorMessage: 'SFTP timeout ao enviar para o tenant SUB' },
    ],
  },
  // Erro — evento S3, falha de conexão
  {
    triggeredBy: TriggerType.S3_EVENT,
    tenantName: TenantName.SUB,
    status: ExecutionStatus.ERROR,
    startedHoursAgo: 4,
    durationSec: 12,
    errorMessage: 'Falha ao conectar no SFTP do tenant SUB (ECONNREFUSED)',
    files: [
      { viewBaseName: base('CONTA_PAGTO_AUX'), suffix: 'MANDALA', status: FileStatus.ERROR, productName: 'MANDALA', referenceDate: '2026-06-15', errorMessage: 'connect ECONNREFUSED 10.0.0.5:22' },
    ],
  },
]
