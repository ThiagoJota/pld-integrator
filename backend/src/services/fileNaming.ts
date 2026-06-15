/**
 * Parser da estrutura de nome dos arquivos de view do eGuardian.
 *
 * Estrutura: {BASE}_{YYYYMMDD}_{SUFIXO}.txt
 *   ex: VIEW_INTEG_MOVFIN_AUX_20260615_MANDALA.txt
 *        ├─────────────────┤ ├──────┤ ├─────┤
 *        baseName            data     sufixo (produto / tenant)
 *
 * O sufixo (após a data) pode conter:
 *   - o produto monitorado (MANDALA, CONTA_CORRENTE, ...)
 *   - um token de tenant (SCD ou SUB) que, quando presente, DETERMINA o destino.
 *     ex: VIEW_INTEG_CLIENTE_AUX_20260615_SCD_MANDALA.txt → tenant SCD
 */

export type TenantToken = 'SCD' | 'SUB'

export interface ParsedFileName {
  raw: string
  baseName: string
  date: string // YYYYMMDD original
  isoDate: string | null // YYYY-MM-DD ou null se data inválida
  product: string // sufixo sem o token de tenant
  tenantToken: TenantToken | null // SCD | SUB detectado no nome
  valid: boolean
  error?: string
}

// Âncora na data de 8 dígitos: base = tudo antes, sufixo = tudo depois (pode conter "_").
const FILE_PATTERN = /^(?<base>.+)_(?<date>\d{8})_(?<suffix>.+)\.txt$/i
const TENANT_TOKENS: TenantToken[] = ['SCD', 'SUB']

export function parseFileName(fileName: string): ParsedFileName {
  const name = fileName.trim()
  const match = name.match(FILE_PATTERN)

  if (!match?.groups) {
    return {
      raw: name,
      baseName: '',
      date: '',
      isoDate: null,
      product: '',
      tenantToken: null,
      valid: false,
      error: 'Nome fora do padrão BASE_YYYYMMDD_SUFIXO.txt',
    }
  }

  const { base, date, suffix } = match.groups
  const isoDate = toIsoDate(date)

  // Separa o token de tenant (SCD/SUB) do restante do sufixo (produto).
  const tokens = suffix.split('_').map((t) => t.toUpperCase())
  const tenantToken = (tokens.find((t) => TENANT_TOKENS.includes(t as TenantToken)) as TenantToken) ?? null
  const product = tokens.filter((t) => t !== tenantToken).join('_')

  return {
    raw: name,
    baseName: base,
    date,
    isoDate,
    product,
    tenantToken,
    valid: isoDate !== null,
    error: isoDate === null ? `Data inválida: ${date}` : undefined,
  }
}

function toIsoDate(yyyymmdd: string): string | null {
  const year = Number(yyyymmdd.slice(0, 4))
  const month = Number(yyyymmdd.slice(4, 6))
  const day = Number(yyyymmdd.slice(6, 8))

  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  const d = new Date(Date.UTC(year, month - 1, day))
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null
  }
  return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`
}

/** Monta um nome de arquivo a partir das partes (útil para testes e previews). */
export function buildFileName(baseName: string, date: string, suffix: string): string {
  return `${baseName}_${date}_${suffix}.txt`
}
