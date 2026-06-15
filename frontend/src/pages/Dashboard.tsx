import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle, XCircle, AlertTriangle, Loader2, Play, RefreshCw } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { executionsApi } from '../services/api'
import { Badge, statusVariant, tenantVariant } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import type { ExecutionStatus } from '../types'

const statusIcons: Record<ExecutionStatus, React.ReactNode> = {
  SUCCESS: <CheckCircle className="w-5 h-5 text-green-500" />,
  ERROR: <XCircle className="w-5 h-5 text-red-500" />,
  PARTIAL: <AlertTriangle className="w-5 h-5 text-yellow-500" />,
  RUNNING: <Loader2 className="w-5 h-5 text-purple-500 animate-spin" />,
}

export function Dashboard() {
  const qc = useQueryClient()

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['executions-stats'],
    queryFn: executionsApi.stats,
    refetchInterval: 15_000,
  })

  const { data: executions, isLoading: execLoading } = useQuery({
    queryKey: ['executions', { page: 1, limit: 8 }],
    queryFn: () => executionsApi.list({ page: 1, limit: 8 }),
    refetchInterval: 10_000,
  })

  const trigger = useMutation({
    mutationFn: () => executionsApi.trigger(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['executions'] })
      qc.invalidateQueries({ queryKey: ['executions-stats'] })
    },
  })

  const statusCount = (status: ExecutionStatus) =>
    stats?.byStatus.find((s) => s.status === status)?._count ?? 0

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">Monitoramento de transferências S3 → Eguardian</p>
        </div>
        <Button
          onClick={() => trigger.mutate()}
          loading={trigger.isPending}
          icon={<Play className="w-4 h-4" />}
        >
          Executar agora
        </Button>
      </div>

      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total execuções', value: stats?.total ?? '—', color: 'text-gray-900' },
          { label: 'Sucesso', value: statusCount('SUCCESS'), color: 'text-green-600' },
          { label: 'Com erros', value: statusCount('ERROR'), color: 'text-red-600' },
          { label: 'Parcial', value: statusCount('PARTIAL'), color: 'text-yellow-600' },
        ].map((item) => (
          <Card key={item.label}>
            <CardBody>
              <p className="text-xs text-gray-500">{item.label}</p>
              <p className={`text-2xl font-bold mt-1 ${item.color}`}>
                {statsLoading ? <span className="text-gray-300">...</span> : item.value}
              </p>
            </CardBody>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-gray-800">Últimas execuções</h2>
                <button
                  onClick={() => qc.invalidateQueries({ queryKey: ['executions'] })}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </CardHeader>
            <div className="divide-y divide-gray-50">
              {execLoading && (
                <div className="px-5 py-8 text-center text-sm text-gray-400">Carregando...</div>
              )}
              {executions?.data.map((ex) => (
                <div key={ex.id} className="flex items-center gap-3 px-5 py-3 hover:bg-gray-50">
                  {statusIcons[ex.status]}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-800 font-mono">{ex.id.slice(-8)}</span>
                      <Badge variant={statusVariant(ex.status)}>{ex.status}</Badge>
                      {ex.tenant && <Badge variant={tenantVariant(ex.tenant.name)}>{ex.tenant.name}</Badge>}
                      <Badge variant="neutral">{ex.triggeredBy}</Badge>
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {formatDistanceToNow(new Date(ex.startedAt), { addSuffix: true, locale: ptBR })}
                      {ex._count && ` · ${ex._count.files} arquivo(s)`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold text-gray-800">Erros recentes</h2>
            </CardHeader>
            <div className="divide-y divide-gray-50">
              {!stats?.recentErrors?.length && (
                <div className="px-5 py-6 text-center">
                  <CheckCircle className="w-8 h-8 text-green-400 mx-auto mb-2" />
                  <p className="text-xs text-gray-400">Nenhum erro recente</p>
                </div>
              )}
              {stats?.recentErrors.map((ex) => (
                <div key={ex.id} className="px-5 py-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-gray-600">{ex.id.slice(-8)}</span>
                    {ex.tenant && <Badge variant={tenantVariant(ex.tenant.name)}>{ex.tenant.name}</Badge>}
                  </div>
                  <p className="text-xs text-red-500 mt-1 truncate">{ex.errorMessage ?? 'Erro desconhecido'}</p>
                  <p className="text-xs text-gray-400">
                    {formatDistanceToNow(new Date(ex.startedAt), { addSuffix: true, locale: ptBR })}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
