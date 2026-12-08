import { useQuery } from '@tanstack/react-query'
import { apiRequest } from '../../lib/apiClient'
import type { PaginatedResponse } from '../org/types'
import type { AuditLogItem, DashboardStats, HealthStatus } from './types'

export function useHealth() {
  return useQuery({
    queryKey: ['system', 'health'],
    queryFn: async () => (await apiRequest<{ data: HealthStatus }>('/health')).data,
    refetchInterval: 30_000,
  })
}

export function useDashboardStats() {
  return useQuery({
    queryKey: ['system', 'dashboard-stats'],
    queryFn: async () => (await apiRequest<{ data: DashboardStats }>('/dashboard/stats')).data,
  })
}

export function useAuditLogs(params: {
  resourceType?: string
  action?: string
  page: number
  pageSize: number
}) {
  const qs = new URLSearchParams()
  if (params.resourceType) qs.set('resource_type', params.resourceType)
  if (params.action) qs.set('action', params.action)
  qs.set('page', String(params.page))
  qs.set('page_size', String(params.pageSize))

  return useQuery({
    queryKey: ['system', 'audit-logs', params],
    queryFn: () => apiRequest<PaginatedResponse<AuditLogItem>>(`/audit-logs?${qs.toString()}`),
  })
}
