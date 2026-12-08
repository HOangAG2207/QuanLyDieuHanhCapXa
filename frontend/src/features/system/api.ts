import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../../lib/apiClient'
import type { PaginatedResponse } from '../org/types'
import type {
  AuditLogItem,
  BrandingSettings,
  DashboardStats,
  HealthStatus,
  LoginBgMode,
} from './types'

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

export function usePublicSettings() {
  return useQuery({
    queryKey: ['system', 'public-settings'],
    queryFn: async () =>
      (await apiRequest<{ data: BrandingSettings }>('/settings/public', { skipAuthRefresh: true }))
        .data,
    staleTime: 60_000,
  })
}

export function useUpdateBranding() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (values: {
      site_title: string
      site_subtitle: string
      site_description: string
      login_bg_mode: LoginBgMode
      commune_name: string
      commune_address: string
      commune_phone: string
      commune_email: string
      company_name: string
      company_hotline: string
      company_website: string
    }) =>
      (
        await apiRequest<{ data: BrandingSettings }>('/settings/branding', {
          method: 'PUT',
          body: JSON.stringify(values),
        })
      ).data,
    onSuccess: (data) => {
      qc.setQueryData(['system', 'public-settings'], data)
    },
  })
}

export function useUploadLoginBackground() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData()
      formData.append('file', file)
      return (
        await apiRequest<{ data: BrandingSettings }>('/settings/login-background', {
          method: 'POST',
          body: formData,
        })
      ).data
    },
    onSuccess: (data) => {
      qc.setQueryData(['system', 'public-settings'], data)
    },
  })
}

export function useUploadCompanyLogo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData()
      formData.append('file', file)
      return (
        await apiRequest<{ data: BrandingSettings }>('/settings/company-logo', {
          method: 'POST',
          body: formData,
        })
      ).data
    },
    onSuccess: (data) => {
      qc.setQueryData(['system', 'public-settings'], data)
    },
  })
}
