import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight, Search, BookMarked } from 'lucide-react'
import { viewsApi } from '../services/api'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Modal } from '../components/ui/Modal'
import type { View, RecordType } from '../types'

interface ViewFormData {
  name: string
  baseName: string
  recordType: RecordType
  description: string
  active: boolean
}

const empty: ViewFormData = { name: '', baseName: '', recordType: 'CADASTRAL', description: '', active: true }

const recordVariant = (rt: RecordType) => (rt === 'CADASTRAL' ? 'info' : 'warning')

export function Views() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<View | null>(null)
  const [form, setForm] = useState<ViewFormData>(empty)

  const { data: views = [], isLoading } = useQuery({ queryKey: ['views'], queryFn: () => viewsApi.list() })

  const create = useMutation({
    mutationFn: (data: ViewFormData) => viewsApi.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['views'] }); closeModal() },
  })
  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: ViewFormData }) => viewsApi.update(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['views'] }); closeModal() },
  })
  const toggle = useMutation({
    mutationFn: (id: string) => viewsApi.toggle(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['views'] }),
  })
  const del = useMutation({
    mutationFn: (id: string) => viewsApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['views'] }),
  })

  function openCreate() { setEditing(null); setForm(empty); setModalOpen(true) }
  function openEdit(v: View) {
    setEditing(v)
    setForm({ name: v.name, baseName: v.baseName, recordType: v.recordType, description: v.description ?? '', active: v.active })
    setModalOpen(true)
  }
  function closeModal() { setModalOpen(false); setEditing(null) }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (editing) update.mutate({ id: editing.id, data: form })
    else create.mutate(form)
  }

  const filtered = views.filter((v) => {
    const matchSearch = v.name.toLowerCase().includes(search.toLowerCase()) || v.baseName.toLowerCase().includes(search.toLowerCase())
    const matchType = !filterType || v.recordType === filterType
    return matchSearch && matchType
  })

  const errorMsg = (create.error || update.error || del.error) as any

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Views do eGuardian</h1>
          <p className="text-sm text-gray-500 mt-0.5">Catálogo de views reconhecidas · {views.length} cadastradas</p>
        </div>
        <Button onClick={openCreate} icon={<Plus className="w-4 h-4" />}>Nova view</Button>
      </div>

      <div className="flex items-start gap-2 bg-blue-50 border border-blue-100 rounded-lg px-4 py-3 text-sm text-blue-800">
        <BookMarked className="w-4 h-4 mt-0.5 shrink-0" />
        <p>Esta lista apenas <b>enriquece o catálogo</b> de views que o eGuardian reconhece. Os arquivos que de fato são integrados (view + sufixo + tenant) são cadastrados em <b>Integrações</b>.</p>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou base..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <select value={filterType} onChange={(e) => setFilterType(e.target.value)}
          className="text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">Todos os tipos</option>
          <option value="CADASTRAL">Cadastral</option>
          <option value="TRANSACIONAL">Transacional</option>
        </select>
      </div>

      <Card>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              {['View', 'Nome base (eGuardian)', 'Tipo', 'Integrações', 'Status', 'Ações'].map((h) => (
                <th key={h} className="text-left text-xs font-medium text-gray-500 px-5 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading && <tr><td colSpan={6} className="px-5 py-8 text-center text-gray-400">Carregando...</td></tr>}
            {filtered.map((v) => (
              <tr key={v.id} className="hover:bg-gray-50">
                <td className="px-5 py-3">
                  <p className="font-medium text-gray-900">{v.name}</p>
                  {v.description && <p className="text-xs text-gray-400">{v.description}</p>}
                </td>
                <td className="px-5 py-3"><code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded text-gray-700">{v.baseName}</code></td>
                <td className="px-5 py-3"><Badge variant={recordVariant(v.recordType)}>{v.recordType}</Badge></td>
                <td className="px-5 py-3 text-gray-500">{v._count?.integrations ?? 0}</td>
                <td className="px-5 py-3"><Badge variant={v.active ? 'success' : 'neutral'}>{v.active ? 'Ativa' : 'Inativa'}</Badge></td>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-1">
                    <button onClick={() => openEdit(v)} className="p-1.5 text-gray-400 hover:text-blue-600 rounded hover:bg-blue-50"><Pencil className="w-3.5 h-3.5" /></button>
                    <button onClick={() => toggle.mutate(v.id)} className="p-1.5 text-gray-400 hover:text-yellow-600 rounded hover:bg-yellow-50">
                      {v.active ? <ToggleRight className="w-3.5 h-3.5" /> : <ToggleLeft className="w-3.5 h-3.5" />}
                    </button>
                    <button onClick={() => { if (confirm(`Excluir "${v.name}"?`)) del.mutate(v.id) }}
                      className="p-1.5 text-gray-400 hover:text-red-600 rounded hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </td>
              </tr>
            ))}
            {!isLoading && filtered.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-8 text-center text-gray-400">Nenhuma view encontrada</td></tr>
            )}
          </tbody>
        </table>
      </Card>

      {errorMsg && !modalOpen && (
        <div className="bg-red-50 border border-red-100 rounded px-3 py-2 text-xs text-red-700">
          {errorMsg.response?.data?.message ?? 'Erro na operação'}
        </div>
      )}

      <Modal open={modalOpen} onClose={closeModal} title={editing ? 'Editar view' : 'Nova view do eGuardian'}>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Nome da view</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="ex: MOVFIN_AUX" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Tipo de registro</label>
              <select value={form.recordType} onChange={(e) => setForm({ ...form, recordType: e.target.value as RecordType })}
                className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="CADASTRAL">Cadastral</option>
                <option value="TRANSACIONAL">Transacional</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Nome base (reconhecido pelo eGuardian)</label>
            <input required value={form.baseName} onChange={(e) => setForm({ ...form, baseName: e.target.value })}
              className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="VIEW_INTEG_MOVFIN_AUX" />
            <p className="text-xs text-gray-400 mt-1">Prefixo do arquivo antes de <code>_YYYYMMDD_SUFIXO.txt</code></p>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Descrição (opcional)</label>
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="view-active" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="rounded" />
            <label htmlFor="view-active" className="text-sm text-gray-700">Ativa</label>
          </div>
          {errorMsg && modalOpen && (
            <div className="bg-red-50 border border-red-100 rounded px-3 py-2 text-xs text-red-700">
              {errorMsg.response?.data?.message ?? 'Erro ao salvar view'}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={closeModal}>Cancelar</Button>
            <Button type="submit" loading={create.isPending || update.isPending}>{editing ? 'Salvar' : 'Criar view'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
