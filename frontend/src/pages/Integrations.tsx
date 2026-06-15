import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight, FileSearch, CheckCircle, XCircle, ArrowRight, Link2 } from 'lucide-react'
import { integrationsApi, viewsApi, tenantsApi } from '../services/api'
import { Badge, tenantVariant } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { Modal } from '../components/ui/Modal'
import type { FileIntegration, RoutingMode, IdentifyResult } from '../types'

interface IntegrationFormData {
  viewId: string
  suffix: string
  routingMode: RoutingMode
  tenantId: string
  description: string
  active: boolean
}

const empty: IntegrationFormData = { viewId: '', suffix: '', routingMode: 'FIXED', tenantId: '', description: '', active: true }

// Painel de teste/identificação
function FileIdentifier() {
  const [fileName, setFileName] = useState('VIEW_INTEG_MOVFIN_AUX_20260615_MANDALA.txt')
  const identify = useMutation({ mutationFn: (f: string) => integrationsApi.identify(f) })
  const r: IdentifyResult | undefined = identify.data

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <FileSearch className="w-4 h-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-gray-800">Testar / identificar arquivo</h2>
        </div>
      </CardHeader>
      <CardBody className="space-y-3">
        <div className="flex gap-2">
          <input value={fileName} onChange={(e) => setFileName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && identify.mutate(fileName)}
            placeholder="VIEW_INTEG_MOVFIN_AUX_20260615_MANDALA.txt"
            className="flex-1 text-sm border border-gray-300 rounded-md px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <Button onClick={() => identify.mutate(fileName)} loading={identify.isPending}>Identificar</Button>
        </div>

        {r && (
          <div className="border border-gray-100 rounded-lg p-3 bg-gray-50 space-y-3">
            {!r.parsed.valid ? (
              <div className="flex items-center gap-2 text-sm text-red-600"><XCircle className="w-4 h-4" />{r.parsed.error}</div>
            ) : (
              <>
                <div className="grid grid-cols-4 gap-3 text-sm">
                  <div><p className="text-xs text-gray-400">Nome base</p><p className="font-mono text-gray-800">{r.parsed.baseName}</p></div>
                  <div><p className="text-xs text-gray-400">Data</p><p className="font-mono text-gray-800">{r.parsed.isoDate}</p></div>
                  <div><p className="text-xs text-gray-400">Sufixo</p><p className="font-mono text-gray-800">{r.parsed.product || '—'}</p></div>
                  <div><p className="text-xs text-gray-400">Token tenant</p>
                    {r.parsed.tenantToken ? <Badge variant={tenantVariant(r.parsed.tenantToken)}>{r.parsed.tenantToken}</Badge> : <span className="font-mono text-gray-400">—</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-gray-200 text-sm flex-wrap">
                  {!r.matchedView ? (
                    <><XCircle className="w-4 h-4 text-red-500" /><span className="text-red-600">Nome base não está no catálogo de views</span></>
                  ) : !r.matchedIntegration ? (
                    <><XCircle className="w-4 h-4 text-yellow-500" /><span className="text-yellow-700">View <b>{r.matchedView.name}</b> existe, mas não há integração com o sufixo <code className="bg-gray-100 px-1 rounded">{r.parsed.product || '(vazio)'}</code></span></>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <Badge variant="info">{r.matchedIntegration.view.name}</Badge>
                      <span className="text-gray-400 font-mono text-xs">{r.matchedIntegration.suffix}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-gray-400" />
                      {r.routedTenant ? <Badge variant={tenantVariant(r.routedTenant.name)}>{r.routedTenant.name}</Badge>
                        : <span className="text-xs text-yellow-600">tenant indeterminado</span>}
                      <span className="ml-auto">
                        {r.willTransfer ? <Badge variant="success">será transferido</Badge> : <Badge variant="neutral">não transfere</Badge>}
                      </span>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  )
}

export function Integrations() {
  const qc = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<FileIntegration | null>(null)
  const [form, setForm] = useState<IntegrationFormData>(empty)

  const { data: integrations = [], isLoading } = useQuery({ queryKey: ['integrations'], queryFn: () => integrationsApi.list() })
  const { data: views = [] } = useQuery({ queryKey: ['views'], queryFn: () => viewsApi.list({ active: true }) })
  const { data: tenants = [] } = useQuery({ queryKey: ['tenants'], queryFn: tenantsApi.list })

  const create = useMutation({
    mutationFn: (data: IntegrationFormData) => integrationsApi.create({ ...data, tenantId: data.tenantId || null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['integrations'] }); qc.invalidateQueries({ queryKey: ['views'] }); closeModal() },
  })
  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: IntegrationFormData }) => integrationsApi.update(id, { ...data, tenantId: data.tenantId || null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['integrations'] }); closeModal() },
  })
  const toggle = useMutation({ mutationFn: (id: string) => integrationsApi.toggle(id), onSuccess: () => qc.invalidateQueries({ queryKey: ['integrations'] }) })
  const del = useMutation({
    mutationFn: (id: string) => integrationsApi.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['integrations'] }); qc.invalidateQueries({ queryKey: ['views'] }) },
  })

  function openCreate() { setEditing(null); setForm(empty); setModalOpen(true) }
  function openEdit(i: FileIntegration) {
    setEditing(i)
    setForm({ viewId: i.viewId, suffix: i.suffix, routingMode: i.routingMode, tenantId: i.tenantId ?? '', description: i.description ?? '', active: i.active })
    setModalOpen(true)
  }
  function closeModal() { setModalOpen(false); setEditing(null) }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (editing) update.mutate({ id: editing.id, data: form })
    else create.mutate(form)
  }

  const selectedView = views.find((v) => v.id === form.viewId)
  const filenamePreview = selectedView ? `${selectedView.baseName}_AAAAMMDD_${form.suffix || 'SUFIXO'}.txt` : null
  const errorMsg = (create.error || update.error) as any

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Integrações de arquivo</h1>
          <p className="text-sm text-gray-500 mt-0.5">Arquivos levados ao eGuardian · {integrations.length} cadastradas</p>
        </div>
        <Button onClick={openCreate} icon={<Plus className="w-4 h-4" />}>Nova integração</Button>
      </div>

      <FileIdentifier />

      <Card>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              {['View eGuardian', 'Sufixo', 'Padrão do arquivo', 'Tenant', 'Status', 'Ações'].map((h) => (
                <th key={h} className="text-left text-xs font-medium text-gray-500 px-5 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading && <tr><td colSpan={6} className="px-5 py-8 text-center text-gray-400">Carregando...</td></tr>}
            {integrations.map((i) => (
              <tr key={i.id} className="hover:bg-gray-50">
                <td className="px-5 py-3">
                  <p className="font-medium text-gray-900">{i.view.name}</p>
                  {i.description && <p className="text-xs text-gray-400">{i.description}</p>}
                </td>
                <td className="px-5 py-3"><code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded text-gray-700">{i.suffix}</code></td>
                <td className="px-5 py-3"><code className="text-xs text-gray-500">{i.view.baseName}_<span className="text-gray-400">AAAAMMDD</span>_{i.suffix}.txt</code></td>
                <td className="px-5 py-3">
                  {i.routingMode === 'BY_FILENAME'
                    ? <span className="text-xs text-purple-600 font-medium">por nome (SCD/SUB)</span>
                    : i.tenant ? <Badge variant={tenantVariant(i.tenant.name)}>{i.tenant.name}</Badge>
                      : <span className="text-xs text-yellow-600">não atribuído</span>}
                </td>
                <td className="px-5 py-3"><Badge variant={i.active ? 'success' : 'neutral'}>{i.active ? 'Ativa' : 'Inativa'}</Badge></td>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-1">
                    <button onClick={() => openEdit(i)} className="p-1.5 text-gray-400 hover:text-blue-600 rounded hover:bg-blue-50"><Pencil className="w-3.5 h-3.5" /></button>
                    <button onClick={() => toggle.mutate(i.id)} className="p-1.5 text-gray-400 hover:text-yellow-600 rounded hover:bg-yellow-50">
                      {i.active ? <ToggleRight className="w-3.5 h-3.5" /> : <ToggleLeft className="w-3.5 h-3.5" />}
                    </button>
                    <button onClick={() => { if (confirm('Excluir esta integração?')) del.mutate(i.id) }}
                      className="p-1.5 text-gray-400 hover:text-red-600 rounded hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </td>
              </tr>
            ))}
            {!isLoading && integrations.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-10 text-center">
                <Link2 className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <p className="text-sm text-gray-400">Nenhuma integração. Cadastre o primeiro arquivo a integrar.</p>
              </td></tr>
            )}
          </tbody>
        </table>
      </Card>

      <Modal open={modalOpen} onClose={closeModal} title={editing ? 'Editar integração' : 'Nova integração de arquivo'}>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">View do eGuardian</label>
            <select required value={form.viewId} onChange={(e) => setForm({ ...form, viewId: e.target.value })}
              className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">Selecione a view...</option>
              {views.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.baseName})</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Sufixo (após a data)</label>
            <input required value={form.suffix} onChange={(e) => setForm({ ...form, suffix: e.target.value.toUpperCase() })}
              className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="MANDALA" />
            {filenamePreview && (
              <p className="text-xs text-gray-500 mt-1">Arquivo esperado: <code className="bg-gray-100 px-1 rounded">{filenamePreview}</code></p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Roteamento de tenant</label>
            <select value={form.routingMode} onChange={(e) => setForm({ ...form, routingMode: e.target.value as RoutingMode })}
              className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="FIXED">Tenant fixo</option>
              <option value="BY_FILENAME">Pelo nome do arquivo (token SCD/SUB)</option>
            </select>
            <p className="text-xs text-gray-400 mt-1">
              {form.routingMode === 'BY_FILENAME'
                ? 'O destino é o tenant cujo token (SCD/SUB) aparece no nome — para arquivos enviados a ambos.'
                : 'O arquivo sempre vai para o tenant fixo escolhido abaixo.'}
            </p>
          </div>

          {form.routingMode === 'FIXED' && (
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Tenant destino</label>
              <select value={form.tenantId} onChange={(e) => setForm({ ...form, tenantId: e.target.value })}
                className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">Não atribuído</option>
                {tenants.map((t) => <option key={t.id} value={t.id}>{t.label} ({t.name})</option>)}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Descrição (opcional)</label>
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="ex: Produto Mandala" />
          </div>

          <div className="flex items-center gap-2">
            <input type="checkbox" id="int-active" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="rounded" />
            <label htmlFor="int-active" className="text-sm text-gray-700">Ativa</label>
          </div>

          {errorMsg && (
            <div className="bg-red-50 border border-red-100 rounded px-3 py-2 text-xs text-red-700">
              {errorMsg.response?.data?.message ?? 'Erro ao salvar integração'}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={closeModal}>Cancelar</Button>
            <Button type="submit" loading={create.isPending || update.isPending}>{editing ? 'Salvar' : 'Criar integração'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
