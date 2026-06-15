import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Server, Pencil, Eye, EyeOff, Plus, Plug, CheckCircle, XCircle } from 'lucide-react'
import { tenantsApi, type SftpTestResult } from '../services/api'
import { Badge, tenantVariant } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { Modal } from '../components/ui/Modal'
import type { Tenant, TenantName } from '../types'

interface TenantFormData {
  name: TenantName
  label: string
  sftpHost: string
  sftpPort: number
  sftpUser: string
  sftpSecretArn: string
  sftpRemotePath: string
  active: boolean
}

const ALL_TENANT_NAMES: TenantName[] = ['SCD', 'SUB']

const emptyForm: TenantFormData = {
  name: 'SCD',
  label: '',
  sftpHost: '',
  sftpPort: 22,
  sftpUser: '',
  sftpSecretArn: '',
  sftpRemotePath: '/uploads/views',
  active: true,
}

export function Tenants() {
  const qc = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Tenant | null>(null)
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({})
  const [form, setForm] = useState<TenantFormData>(emptyForm)
  const [cardTest, setCardTest] = useState<Record<string, { loading?: boolean; result?: SftpTestResult; error?: string }>>({})

  const { data: tenants = [], isLoading } = useQuery({
    queryKey: ['tenants'],
    queryFn: tenantsApi.list,
  })

  const create = useMutation({
    mutationFn: (data: TenantFormData) => tenantsApi.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenants'] }); closeModal() },
  })

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: TenantFormData }) => tenantsApi.update(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenants'] }); closeModal() },
  })

  const toggle = useMutation({
    mutationFn: (id: string) => tenantsApi.toggle(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tenants'] }),
  })

  const testConn = useMutation({
    mutationFn: (data: TenantFormData) =>
      tenantsApi.testConnection({
        sftpHost: data.sftpHost,
        sftpPort: data.sftpPort,
        sftpUser: data.sftpUser,
        sftpSecretArn: data.sftpSecretArn,
        sftpRemotePath: data.sftpRemotePath,
      }),
  })

  const registeredNames = new Set(tenants.map((t) => t.name))
  const availableNames = ALL_TENANT_NAMES.filter((n) => !registeredNames.has(n))

  function openCreate() {
    setEditing(null)
    testConn.reset()
    setForm({ ...emptyForm, name: availableNames[0] ?? 'SCD' })
    setModalOpen(true)
  }

  function openEdit(t: Tenant) {
    setEditing(t)
    testConn.reset()
    setForm({
      name: t.name,
      label: t.label,
      sftpHost: t.sftpHost,
      sftpPort: t.sftpPort,
      sftpUser: t.sftpUser,
      sftpSecretArn: t.sftpSecretArn,
      sftpRemotePath: t.sftpRemotePath,
      active: t.active,
    })
    setModalOpen(true)
  }

  function closeModal() { setModalOpen(false); setEditing(null); testConn.reset() }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (editing) update.mutate({ id: editing.id, data: form })
    else create.mutate(form)
  }

  async function testCard(t: Tenant) {
    setCardTest((m) => ({ ...m, [t.id]: { loading: true } }))
    try {
      const result = await tenantsApi.testConnection({
        sftpHost: t.sftpHost,
        sftpPort: t.sftpPort,
        sftpUser: t.sftpUser,
        sftpSecretArn: t.sftpSecretArn,
        sftpRemotePath: t.sftpRemotePath,
      })
      setCardTest((m) => ({ ...m, [t.id]: { result } }))
    } catch (e: any) {
      setCardTest((m) => ({ ...m, [t.id]: { error: e?.response?.data?.message ?? 'Falha ao testar a conexão' } }))
    }
  }

  const errorMsg = (create.error || update.error) as any

  if (isLoading) return <div className="p-6 text-gray-400">Carregando...</div>

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Tenants</h1>
          <p className="text-sm text-gray-500 mt-0.5">Configuração dos ambientes SCD e SUB do Eguardian</p>
        </div>
        <Button
          onClick={openCreate}
          disabled={availableNames.length === 0}
          icon={<Plus className="w-4 h-4" />}
        >
          {availableNames.length === 0 ? 'SCD e SUB cadastrados' : 'Cadastrar tenant'}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-5">
        {tenants.map((t) => (
          <Card key={t.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${t.name === 'SCD' ? 'bg-blue-100' : 'bg-orange-100'}`}>
                    <Server className={`w-4 h-4 ${t.name === 'SCD' ? 'text-blue-600' : 'text-orange-600'}`} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-semibold text-gray-900">{t.label}</h2>
                      <Badge variant={tenantVariant(t.name)}>{t.name}</Badge>
                    </div>
                    <p className="text-xs text-gray-400">{t._count?.integrations ?? 0} integrações</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={t.active ? 'success' : 'neutral'}>{t.active ? 'Ativo' : 'Inativo'}</Badge>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Plug className="w-3.5 h-3.5" />}
                    loading={cardTest[t.id]?.loading}
                    onClick={() => testCard(t)}
                  >
                    Testar
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => toggle.mutate(t.id)}>
                    {t.active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => openEdit(t)} icon={<Pencil className="w-3.5 h-3.5" />}>
                    Editar
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardBody className="space-y-2">
              {[
                { label: 'Host SFTP', value: t.sftpHost },
                { label: 'Porta', value: String(t.sftpPort) },
                { label: 'Usuário', value: t.sftpUser },
                { label: 'Path remoto', value: t.sftpRemotePath },
                {
                  label: 'Secret ARN',
                  value: showSecrets[t.id]
                    ? t.sftpSecretArn
                    : t.sftpSecretArn.replace(/:.+:secret:.+/, ':secret:***'),
                  action: (
                    <button
                      onClick={() => setShowSecrets((s) => ({ ...s, [t.id]: !s[t.id] }))}
                      className="ml-1 text-gray-400 hover:text-gray-600"
                    >
                      {showSecrets[t.id] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    </button>
                  ),
                },
              ].map((row) => (
                <div key={row.label} className="flex items-start justify-between text-sm">
                  <span className="text-gray-500 w-28 shrink-0">{row.label}</span>
                  <span className="text-gray-800 font-mono text-xs text-right break-all flex items-center gap-1">
                    {row.value}
                    {row.action}
                  </span>
                </div>
              ))}

              {(() => {
                const ct = cardTest[t.id]
                if (!ct || ct.loading) return null
                const ok = ct.result?.ok
                const pathOk = ct.result?.pathAccessible
                const cls = ct.error || !ok
                  ? 'bg-red-50 border-red-100 text-red-700'
                  : pathOk
                    ? 'bg-green-50 border-green-100 text-green-700'
                    : 'bg-yellow-50 border-yellow-100 text-yellow-800'
                return (
                  <div className={`flex items-start gap-2 rounded px-2.5 py-2 text-xs border mt-2 ${cls}`}>
                    {ct.error || !ok ? <XCircle className="w-4 h-4 mt-0.5 shrink-0" /> : <CheckCircle className="w-4 h-4 mt-0.5 shrink-0" />}
                    <span>
                      {ct.error ?? ct.result?.message}
                      {ct.result && <span className="opacity-60"> ({ct.result.durationMs} ms)</span>}
                    </span>
                  </div>
                )
              })()}
            </CardBody>
          </Card>
        ))}

        {tenants.length === 0 && (
          <div className="col-span-2 text-center py-10 text-gray-400">
            <Server className="w-8 h-8 mx-auto mb-2 text-gray-300" />
            <p className="text-sm">Nenhum tenant cadastrado. Comece cadastrando SCD e SUB.</p>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editing ? `Editar tenant — ${editing.name}` : 'Cadastrar tenant'}
        size="lg"
      >
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Ambiente</label>
              {editing ? (
                <input
                  disabled value={form.name}
                  className="w-full text-sm border border-gray-200 bg-gray-50 rounded-md px-3 py-2 text-gray-500"
                />
              ) : (
                <select
                  required value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value as TenantName })}
                  className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {availableNames.map((n) => (
                    <option key={n} value={n}>{n} {n === 'SCD' ? '(Base SCD)' : '(Base SUB)'}</option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Label</label>
              <input
                required value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="ex: Base SCD"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-700 mb-1">Host SFTP</label>
              <input
                required value={form.sftpHost}
                onChange={(e) => setForm({ ...form, sftpHost: e.target.value })}
                className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                placeholder="sftp.eguardian.example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Porta</label>
              <input
                required type="number" value={form.sftpPort}
                onChange={(e) => setForm({ ...form, sftpPort: Number(e.target.value) })}
                className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Usuário SFTP</label>
            <input
              required value={form.sftpUser}
              onChange={(e) => setForm({ ...form, sftpUser: e.target.value })}
              className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Secret ARN (Secrets Manager)</label>
            <input
              required value={form.sftpSecretArn}
              onChange={(e) => setForm({ ...form, sftpSecretArn: e.target.value })}
              className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              placeholder="arn:aws:secretsmanager:us-east-1:..."
            />
            <p className="text-xs text-gray-400 mt-1">
              A senha/chave SFTP fica no Secrets Manager — nunca é digitada aqui.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Path remoto</label>
            <input
              required value={form.sftpRemotePath}
              onChange={(e) => setForm({ ...form, sftpRemotePath: e.target.value })}
              className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              placeholder="/uploads/views"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox" id="tenant-active" checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="rounded"
            />
            <label htmlFor="tenant-active" className="text-sm text-gray-700">Ativo</label>
          </div>

          {testConn.data && (
            <div className={`flex items-start gap-2 rounded px-3 py-2 text-xs border ${
              testConn.data.ok
                ? testConn.data.pathAccessible
                  ? 'bg-green-50 border-green-100 text-green-700'
                  : 'bg-yellow-50 border-yellow-100 text-yellow-800'
                : 'bg-red-50 border-red-100 text-red-700'
            }`}>
              {testConn.data.ok ? <CheckCircle className="w-4 h-4 mt-0.5 shrink-0" /> : <XCircle className="w-4 h-4 mt-0.5 shrink-0" />}
              <span>{testConn.data.message} <span className="opacity-60">({testConn.data.durationMs} ms)</span></span>
            </div>
          )}
          {testConn.isError && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-100 rounded px-3 py-2 text-xs text-red-700">
              <XCircle className="w-4 h-4 mt-0.5 shrink-0" />
              {(testConn.error as any)?.response?.data?.message ?? 'Falha ao testar a conexão'}
            </div>
          )}

          {errorMsg && (
            <div className="bg-red-50 border border-red-100 rounded px-3 py-2 text-xs text-red-700">
              {errorMsg.response?.data?.message ?? 'Erro ao salvar tenant'}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            <Button
              variant="secondary"
              type="button"
              icon={<Plug className="w-3.5 h-3.5" />}
              loading={testConn.isPending}
              disabled={!form.sftpHost || !form.sftpUser || !form.sftpSecretArn || !form.sftpRemotePath}
              onClick={() => testConn.mutate(form)}
            >
              Testar conexão
            </Button>
            <div className="flex gap-2">
            <Button variant="secondary" type="button" onClick={closeModal}>Cancelar</Button>
            <Button type="submit" loading={create.isPending || update.isPending}>
              {editing ? 'Salvar configuração' : 'Cadastrar tenant'}
            </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
