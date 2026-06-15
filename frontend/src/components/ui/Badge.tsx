import { clsx } from 'clsx'

type Variant = 'success' | 'error' | 'warning' | 'info' | 'neutral' | 'running'

const variants: Record<Variant, string> = {
  success: 'bg-green-100 text-green-800 border-green-200',
  error: 'bg-red-100 text-red-800 border-red-200',
  warning: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  info: 'bg-blue-100 text-blue-800 border-blue-200',
  neutral: 'bg-gray-100 text-gray-700 border-gray-200',
  running: 'bg-purple-100 text-purple-800 border-purple-200 animate-pulse',
}

export function Badge({ children, variant = 'neutral' }: { children: React.ReactNode; variant?: Variant }) {
  return (
    <span className={clsx('inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border', variants[variant])}>
      {children}
    </span>
  )
}

export function statusVariant(status: string): Variant {
  const map: Record<string, Variant> = {
    SUCCESS: 'success',
    ERROR: 'error',
    PARTIAL: 'warning',
    RUNNING: 'running',
    SKIPPED: 'neutral',
  }
  return map[status] ?? 'neutral'
}

export function tenantVariant(name: string): Variant {
  return name === 'SCD' ? 'info' : 'warning'
}
