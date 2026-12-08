import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../../lib/apiClient'
import type { PaginatedResponse } from '../org/types'
import type { HamletFormValues, ResidentFormValues } from './schemas'
import type { CatalogItem, Hamlet, Resident } from './types'

function buildQuery(params: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

// ---- Hamlets & Reference Catalogs ----

export function useHamlets(params: { search?: string; page: number; pageSize: number }) {
  return useQuery({
    queryKey: ['hamlets', params],
    queryFn: () =>
      apiRequest<PaginatedResponse<Hamlet>>(
        `/hamlets${buildQuery({
          search: params.search,
          page: params.page,
          page_size: params.pageSize,
        })}`,
      ),
  })
}

export function useCreateHamlet() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: HamletFormValues) =>
      apiRequest<{ data: Hamlet }>('/hamlets', {
        method: 'POST',
        body: JSON.stringify({
          code: values.code,
          name: values.name,
          leader_name: values.leader_name || null,
          leader_phone: values.leader_phone || null,
          sort_order: values.sort_order,
          is_active: values.is_active,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['hamlets'] })
    },
  })
}

export function useUpdateHamlet() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: HamletFormValues }) =>
      apiRequest<{ data: Hamlet }>(`/hamlets/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          code: values.code,
          name: values.name,
          leader_name: values.leader_name || null,
          leader_phone: values.leader_phone || null,
          sort_order: values.sort_order,
          is_active: values.is_active,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['hamlets'] })
    },
  })
}

export function useDeleteHamlet() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/hamlets/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['hamlets'] })
    },
  })
}

export function useEthnicities() {
  return useQuery({
    queryKey: ['catalogs', 'ethnicities'],
    queryFn: async () => (await apiRequest<{ data: CatalogItem[] }>('/catalogs/ethnicities')).data,
    staleTime: 10 * 60_000,
  })
}

export function useReligions() {
  return useQuery({
    queryKey: ['catalogs', 'religions'],
    queryFn: async () => (await apiRequest<{ data: CatalogItem[] }>('/catalogs/religions')).data,
    staleTime: 10 * 60_000,
  })
}

// ---- Residents ----

export function useResidents(params: {
  search?: string
  gender?: string
  status?: string
  page: number
  pageSize: number
}) {
  return useQuery({
    queryKey: ['residents', params],
    queryFn: () =>
      apiRequest<PaginatedResponse<Resident>>(
        `/residents${buildQuery({
          search: params.search,
          gender: params.gender,
          status: params.status,
          page: params.page,
          page_size: params.pageSize,
        })}`,
      ),
  })
}

function residentPayload(values: ResidentFormValues) {
  return {
    personal_id: values.personal_id || null,
    full_name: values.full_name,
    date_of_birth: values.date_of_birth,
    gender: values.gender,
    ethnicity_id: values.ethnicity_id || null,
    religion_id: values.religion_id || null,
    hometown: values.hometown || null,
    phone: values.phone || null,
    occupation: values.occupation || null,
    status: values.status,
    note: values.note || null,
  }
}

export function useCreateResident() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: ResidentFormValues) =>
      apiRequest<{ data: Resident }>('/residents', {
        method: 'POST',
        body: JSON.stringify(residentPayload(values)),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['residents'] })
    },
  })
}

export function useUpdateResident() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: ResidentFormValues }) =>
      apiRequest<{ data: Resident }>(`/residents/${id}`, {
        method: 'PUT',
        body: JSON.stringify(residentPayload(values)),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['residents'] })
    },
  })
}

export function useDeleteResident() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/residents/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['residents'] })
    },
  })
}
