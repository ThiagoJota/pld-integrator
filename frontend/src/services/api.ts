import axios from 'axios'
import type { Tenant, TenantName, View, FileIntegration, Execution, Schedule, IdentifyResult, PaginatedResponse, StatsSummary } from '../types'

const http = axios.create({ baseURL: '/api' })

export interface SftpTestResult {
  ok: boolean
  message: string
  durationMs: number
  pathAccessible?: boolean
}

export interface SftpTestParams {
  sftpHost: string
  sftpPort: number
  sftpUser: string
  sftpSecretArn: string
  sftpRemotePath: string
}

// Tenants
export const tenantsApi = {
  list: () => http.get<Tenant[]>('/tenants').then((r) => r.data),
  get: (id: string) => http.get<Tenant>(`/tenants/${id}`).then((r) => r.data),
  create: (data: { name: TenantName } & Partial<Tenant>) =>
    http.post<Tenant>('/tenants', data).then((r) => r.data),
  update: (id: string, data: Partial<Tenant>) => http.put<Tenant>(`/tenants/${id}`, data).then((r) => r.data),
  toggle: (id: string) => http.patch<Tenant>(`/tenants/${id}/toggle`).then((r) => r.data),
  testConnection: (data: SftpTestParams) =>
    http.post<SftpTestResult>('/tenants/test-connection', data).then((r) => r.data),
}

// Schedules
export const schedulesApi = {
  list: () => http.get<Schedule[]>('/schedules').then((r) => r.data),
  create: (data: Omit<Schedule, 'id' | 'tenant' | 'createdAt' | 'updatedAt' | 'lastRunAt' | 'nextRunAt'>) =>
    http.post<Schedule>('/schedules', data).then((r) => r.data),
  update: (id: string, data: Partial<Schedule>) => http.put<Schedule>(`/schedules/${id}`, data).then((r) => r.data),
  toggle: (id: string) => http.patch<Schedule>(`/schedules/${id}/toggle`).then((r) => r.data),
  delete: (id: string) => http.delete(`/schedules/${id}`),
}

// Views — catálogo do eGuardian
export const viewsApi = {
  list: (params?: { active?: boolean; recordType?: string }) =>
    http.get<View[]>('/views', { params }).then((r) => r.data),
  get: (id: string) => http.get<View>(`/views/${id}`).then((r) => r.data),
  create: (data: Omit<View, 'id' | 'createdAt' | 'updatedAt' | '_count'>) =>
    http.post<View>('/views', data).then((r) => r.data),
  update: (id: string, data: Partial<View>) => http.put<View>(`/views/${id}`, data).then((r) => r.data),
  toggle: (id: string) => http.patch<View>(`/views/${id}/toggle`).then((r) => r.data),
  delete: (id: string) => http.delete(`/views/${id}`),
}

// Integrações de arquivo
export const integrationsApi = {
  list: (params?: { viewId?: string; tenantId?: string; active?: boolean }) =>
    http.get<FileIntegration[]>('/integrations', { params }).then((r) => r.data),
  get: (id: string) => http.get<FileIntegration>(`/integrations/${id}`).then((r) => r.data),
  create: (data: Omit<FileIntegration, 'id' | 'view' | 'tenant' | 'createdAt' | 'updatedAt'>) =>
    http.post<FileIntegration>('/integrations', data).then((r) => r.data),
  update: (id: string, data: Partial<FileIntegration>) =>
    http.put<FileIntegration>(`/integrations/${id}`, data).then((r) => r.data),
  toggle: (id: string) => http.patch<FileIntegration>(`/integrations/${id}/toggle`).then((r) => r.data),
  delete: (id: string) => http.delete(`/integrations/${id}`),
  identify: (fileName: string) =>
    http.post<IdentifyResult>('/integrations/identify', { fileName }).then((r) => r.data),
}

// Executions
export const executionsApi = {
  list: (params?: { page?: number; limit?: number; status?: string; tenantId?: string }) =>
    http.get<PaginatedResponse<Execution>>('/executions', { params }).then((r) => r.data),
  get: (id: string) => http.get<Execution>(`/executions/${id}`).then((r) => r.data),
  trigger: (data?: { tenantId?: string; viewIds?: string[] }) =>
    http.post<{ executionId: string; message: string }>('/executions/trigger', data ?? {}).then((r) => r.data),
  stats: () => http.get<StatsSummary>('/executions/stats/summary').then((r) => r.data),
}
