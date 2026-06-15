import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight, Clock, Calendar } from 'lucide-react'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { schedulesApi, tenantsApi } from '../services/api'
import { Badge, tenantVariant } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Modal } from '../components/ui/Modal'
import type { Schedule } from '../types'

interface ScheduleFormData {
  name: string
  cronExpression: string
  timezone: string
  tenantId: string
  active: boolean
}

const empty: ScheduleFormData = {
  name: '',
  cronExpression: '0 2 * * *',
  timezone: 'America/Sao_Paulo',
  tenantId: '',
  active: true,
}

// Presets de cron mais comuns para PLD
const cronPresets = [
  { label: 'Diário às 02:00', value: '0 2 * * *' },
  { label: 'Diário às 06:00', value: '0 6 * * *' },
  { label: 'A cada 1 hora', value: '0 * * * *' },
  { label: 'A cada 30 min', value: '*/30 * * * *' },
  { label: 'Seg–Sex às 07:00', value: '0 7 * * 1-5' },
  { label: 'Personalizado', value: 'custom' },
]

function describeCron(expr: string): string {
  const preset = cronPresets.find((p) => p.value === expr)
  if (preset && preset.value !== 'custom') return preset.label
  return expr
}

export function Schedules() {
  const qc = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Schedule | null>(null)
  const [form, setForm] = useState<ScheduleFormData>(empty)
  const [preset, setPreset] = useState('0 2 * * *')

  const { data: schedules = [], isLoading } = useQuery({
    queryKey: ['schedules'],
    queryFn: schedulesApi.list,
  })

  const { data: tenants = [] } = useQuery({ queryKey: ['tenants'], queryFn: tenantsApi.list })

  const create = useMutation({
    mutationFn: (data: ScheduleFormData) =>
      schedulesApi.create({ ...data, tenantId: data.tenantId || null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['schedules'] }); closeModal() },
  })

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: ScheduleFormData }) =>
      schedulesApi.update(id, { ...data, tenantId: data.tenantId || null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['schedules'] }); closeModal() },
  })

  const toggle = useMutation({
    mutationFn: (id: string) => schedulesApi.toggle(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['schedules'] }),
  })

  const del = useMutation({
    mutationFn: (id: string) => schedulesApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['schedules'] }),
  })

  function openCreate() {
    setEditing(null); setForm(empty); setPreset('0 2 * * *'); setModalOpen(true)
  }
  function openEdit(s: Schedule) {
    setEditing(s)
    setForm({
      name: s.name,
      cronExpression: s.cronExpression,
      timezone: s.timezone,
      tenantId: s.tenantId ?? '',
      active: s.active,
    })
    setPreset(cronPresets.some((p) => p.value === s.cronExpression) ? s.cronExpression : 'custom')
    setModalOpen(true)
  }
  function closeModal() { setModalOpen(false); setEditing(null) }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (editing) update.mutate({ id: editing.id, data: form })
    else create.mutate(form)
  }

  const errorMsg = (create.error || update.error) as any

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Agendamentos</h1>
          <p className="text-sm text-gray-500 mt-0.5">Disparos automáticos de transferência por cron</p>
        </div>
        <Button onClick={openCreate} icon={<Plus className="w-4 h-4" />}>Novo agendamento</Button>
      </div>

      <Card>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              {['Nome', 'Frequência', 'Tenant', 'Última exec.', 'Próxima exec.', 'Status', 'Ações'].map((h) => (
                <th key={h} className="text-left text-xs font-medium text-gray-500 px-5 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading && (
              <tr><td colSpan={7} className="px-5 py-8 text-center text-gray-400">Carregando...</td></tr>
            )}
            {schedules.map((s) => (
              <tr key={s.id} className="hover:bg-gray-50">
                <td className="px-5 py-3 font-medium text-gray-900">{s.name}</td>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-gray-700">{describeCron(s.cronExpression)}</span>
                    <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded text-gray-500">{s.cronExpression}</code>
                  </div>
                </td>
                <td className="px-5 py-3">
                  {s.tenant ? <Badge variant={tenantVariant(s.tenant.name)}>{s.tenant.name}</Badge>
                    : <span className="text-xs text-gray-400">Todos</span>}
                </td>
                <td className="px-5 py-3 text-xs text-gray-500">
                  {s.lastRunAt ? format(new Date(s.lastRunAt), 'dd/MM HH:mm', { locale: ptBR }) : '—'}
                </td>
                <td className="px-5 py-3 text-xs text-gray-500">
                  {s.nextRunAt ? format(new Date(s.nextRunAt), 'dd/MM HH:mm', { locale: ptBR }) : '—'}
                </td>
                <td className="px-5 py-3">
                  <Badge variant={s.active ? 'success' : 'neutral'}>{s.active ? 'Ativo' : 'Pausado'}</Badge>
                </td>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-1">
                    <button onClick={() => openEdit(s)} className="p-1.5 text-gray-400 hover:text-blue-600 rounded hover:bg-blue-50">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => toggle.mutate(s.id)} className="p-1.5 text-gray-400 hover:text-yellow-600 rounded hover:bg-yellow-50">
                      {s.active ? <ToggleRight className="w-3.5 h-3.5" /> : <ToggleLeft className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => { if (confirm(`Excluir agendamento "${s.name}"?`)) del.mutate(s.id) }}
                      className="p-1.5 text-gray-400 hover:text-red-600 rounded hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!isLoading && schedules.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center">
                  <Calendar className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-400">Nenhum agendamento configurado</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      <Modal open={modalOpen} onClose={closeModal} title={editing ? 'Editar agendamento' : 'Novo agendamento'}>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Nome</label>
            <input
              required value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="ex: Carga diária PLD"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Frequência</label>
            <select
              value={preset}
              onChange={(e) => {
                setPreset(e.target.value)
                if (e.target.value !== 'custom') setForm({ ...form, cronExpression: e.target.value })
              }}
              className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {cronPresets.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>

          {preset === 'custom' && (
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Expressão cron</label>
              <input
                required value={form.cronExpression}
                onChange={(e) => setForm({ ...form, cronExpression: e.target.value })}
                className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                placeholder="0 2 * * *"
              />
              <p className="text-xs text-gray-400 mt-1">Formato: minuto hora dia-mês mês dia-semana</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Fuso horário</label>
              <select
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="America/Sao_Paulo">America/Sao_Paulo</option>
                <option value="UTC">UTC</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Tenant</label>
              <select
                value={form.tenantId}
                onChange={(e) => setForm({ ...form, tenantId: e.target.value })}
                className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Todos (SCD + SUB)</option>
                {tenants.map((t) => <option key={t.id} value={t.id}>{t.label} ({t.name})</option>)}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox" id="sched-active" checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="rounded"
            />
            <label htmlFor="sched-active" className="text-sm text-gray-700">Ativo</label>
          </div>

          {errorMsg && (
            <div className="bg-red-50 border border-red-100 rounded px-3 py-2 text-xs text-red-700">
              {errorMsg.response?.data?.message ?? 'Erro ao salvar agendamento'}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={closeModal}>Cancelar</Button>
            <Button type="submit" loading={create.isPending || update.isPending}>
              {editing ? 'Salvar' : 'Criar agendamento'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
