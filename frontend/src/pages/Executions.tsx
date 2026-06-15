import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Play, ChevronDown, ChevronRight, RefreshCw, Filter } from 'lucide-react'
import { formatDistanceToNow, format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { executionsApi, tenantsApi } from '../services/api'
import { Badge, statusVariant, tenantVariant } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import type { Execution, ExecutionStatus } from '../types'

const triggerLabel: Record<string, string> = {
  MANUAL: 'Manual',
  CRON: 'Agendado',
  S3_EVENT: 'S3 Evento',
}

function ExecutionRow({ ex }: { ex: Execution }) {
  const [open, setOpen] = useState(false)
  const { data: detail } = useQuery({
    queryKey: ['execution', ex.id],
    queryFn: () => executionsApi.get(ex.id),
    enabled: open,
  })

  return (
    <>
      <tr
        className="hover:bg-gray-50 cursor-pointer"
        onClick={() => setOpen((o) => !o)}
      >
        <td className="px-5 py-3">
          <div className="flex items-center gap-1.5">
            {open ? <ChevronDown className="w-3.5 h-3.5 text-gray-400" /> : <ChevronRight className="w-3.5 h-3.5 text-gray-400" />}
            <code className="text-xs text-gray-600">{ex.id.slice(-12)}</code>
          </div>
        </td>
        <td className="px-5 py-3"><Badge variant={statusVariant(ex.status)}>{ex.status}</Badge></td>
        <td className="px-5 py-3">
          {ex.tenant ? <Badge variant={tenantVariant(ex.tenant.name)}>{ex.tenant.name}</Badge> : <span className="text-xs text-gray-400">Todos</span>}
        </td>
        <td className="px-5 py-3"><Badge variant="neutral">{triggerLabel[ex.triggeredBy] ?? ex.triggeredBy}</Badge></td>
        <td className="px-5 py-3 text-xs text-gray-500">
          {format(new Date(ex.startedAt), 'dd/MM/yyyy HH:mm:ss')}
        </td>
        <td className="px-5 py-3 text-xs text-gray-500">
          {ex.finishedAt
            ? formatDistanceToNow(new Date(ex.startedAt), { addSuffix: false, locale: ptBR })
            : '—'}
        </td>
        <td className="px-5 py-3 text-xs text-gray-500">{ex._count?.files ?? 0}</td>
      </tr>
      {open && (
        <tr>
          <td colSpan={7} className="bg-slate-50 border-b border-gray-100">
            <div className="px-10 py-3">
              {!detail ? (
                <p className="text-xs text-gray-400">Carregando detalhes...</p>
              ) : (
                <div className="space-y-2">
                  {detail.errorMessage && (
                    <div className="bg-red-50 border border-red-100 rounded px-3 py-2 text-xs text-red-700">
                      {detail.errorMessage}
                    </div>
                  )}
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-gray-400">
                        {['View', 'Sufixo', 'Arquivo S3', 'Status', 'Erro', 'Transferido em'].map((h) => (
                          <th key={h} className="text-left font-medium pb-1">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detail.files?.map((f) => (
                        <tr key={f.id}>
                          <td className="py-1.5 font-medium text-gray-700">{f.integration.view.name}</td>
                          <td className="py-1.5 font-mono text-gray-500">{f.integration.suffix}</td>
                          <td className="py-1.5 font-mono text-gray-500 truncate max-w-[180px]">{f.s3Key}</td>
                          <td className="py-1.5"><Badge variant={statusVariant(f.status)}>{f.status}</Badge></td>
                          <td className="py-1.5 text-red-500">{f.errorMessage ?? '—'}</td>
                          <td className="py-1.5 text-gray-400">
                            {f.transferredAt ? format(new Date(f.transferredAt), 'HH:mm:ss') : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

export function Executions() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [tenantFilter, setTenantFilter] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['executions', { page, status: statusFilter, tenantId: tenantFilter }],
    queryFn: () => executionsApi.list({ page, limit: 20, status: statusFilter || undefined, tenantId: tenantFilter || undefined }),
    refetchInterval: 8_000,
  })

  const { data: tenants = [] } = useQuery({ queryKey: ['tenants'], queryFn: tenantsApi.list })

  const trigger = useMutation({
    mutationFn: () => executionsApi.trigger(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['executions'] }),
  })

  const totalPages = data ? Math.ceil(data.total / 20) : 1

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Execuções</h1>
          <p className="text-sm text-gray-500 mt-0.5">Histórico completo de transferências</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => qc.invalidateQueries({ queryKey: ['executions'] })} className="p-2 text-gray-400 hover:text-gray-600">
            <RefreshCw className="w-4 h-4" />
          </button>
          <Button onClick={() => trigger.mutate()} loading={trigger.isPending} icon={<Play className="w-4 h-4" />}>
            Executar agora
          </Button>
        </div>
      </div>

      <div className="flex gap-3">
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <Filter className="w-4 h-4" /> Filtrar:
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
          className="text-sm border border-gray-300 rounded-md px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Todos os status</option>
          {(['SUCCESS', 'ERROR', 'PARTIAL', 'RUNNING'] as ExecutionStatus[]).map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={tenantFilter}
          onChange={(e) => { setTenantFilter(e.target.value); setPage(1) }}
          className="text-sm border border-gray-300 rounded-md px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Todos os tenants</option>
          {tenants.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </div>

      <Card>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              {['ID', 'Status', 'Tenant', 'Trigger', 'Iniciado em', 'Duração', 'Arquivos'].map((h) => (
                <th key={h} className="text-left text-xs font-medium text-gray-500 px-5 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading && (
              <tr><td colSpan={7} className="px-5 py-8 text-center text-gray-400">Carregando...</td></tr>
            )}
            {data?.data.map((ex) => <ExecutionRow key={ex.id} ex={ex} />)}
            {!isLoading && !data?.data.length && (
              <tr><td colSpan={7} className="px-5 py-8 text-center text-gray-400">Nenhuma execução encontrada</td></tr>
            )}
          </tbody>
        </table>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>{data?.total} registros</span>
          <div className="flex gap-1">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
            <span className="px-3 py-1">Página {page} de {totalPages}</span>
            <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Próxima</Button>
          </div>
        </div>
      )}
    </div>
  )
}
