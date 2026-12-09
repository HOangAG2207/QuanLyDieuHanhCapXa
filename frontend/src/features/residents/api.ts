import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../../lib/apiClient'
import type { PaginatedResponse } from '../org/types'
import type {
  CatalogItemFormValues,
  HamletFormValues,
  SchoolCatalogItemFormValues,
  SchoolFormValues,
} from './schemas'
import type { CatalogItem, Hamlet, School } from './types'

function buildQuery(params: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

// ---- Hamlets & Reference Catalogs ----

export function useHamlets(params: {
  search?: string
  level?: number
  parentId?: string
  isActive?: boolean
  unscoped?: boolean
  /** Also return the ancestors of the user's units, flagged in_scope=false. */
  withAncestors?: boolean
  page: number
  pageSize: number
}, enabled = true) {
  return useQuery({
    queryKey: ['hamlets', params],
    enabled,
    queryFn: () =>
      apiRequest<PaginatedResponse<Hamlet>>(
        `/hamlets${buildQuery({
          search: params.search,
          level: params.level,
          parent_id: params.parentId,
          is_active: params.isActive === undefined ? undefined : String(params.isActive),
          unscoped: params.unscoped ? 'true' : undefined,
          with_ancestors: params.withAncestors ? 'true' : undefined,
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
          parent_id: values.level === 1 ? null : values.parent_id || null,
          level: values.level,
          unit_type: values.unit_type,
          code: values.code,
          name: values.name,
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
          parent_id: values.level === 1 ? null : values.parent_id || null,
          level: values.level,
          unit_type: values.unit_type,
          code: values.code,
          name: values.name,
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

export function useEthnicities(includeInactive = false) {
  return useQuery({
    queryKey: ['catalogs', 'ethnicities', { includeInactive }],
    queryFn: async () =>
      (
        await apiRequest<{ data: CatalogItem[] }>(
          `/catalogs/ethnicities${includeInactive ? '?include_inactive=true' : ''}`,
        )
      ).data,
    staleTime: 60_000,
  })
}

export function useCreateEthnicity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: CatalogItemFormValues) =>
      apiRequest<{ data: CatalogItem }>('/catalogs/ethnicities', {
        method: 'POST',
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['catalogs', 'ethnicities'] })
    },
  })
}

export function useUpdateEthnicity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: CatalogItemFormValues }) =>
      apiRequest<{ data: CatalogItem }>(`/catalogs/ethnicities/${id}`, {
        method: 'PUT',
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['catalogs', 'ethnicities'] })
    },
  })
}

export function useDeleteEthnicity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/catalogs/ethnicities/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['catalogs', 'ethnicities'] })
    },
  })
}

export function useReligions(includeInactive = false) {
  return useQuery({
    queryKey: ['catalogs', 'religions', { includeInactive }],
    queryFn: async () =>
      (
        await apiRequest<{ data: CatalogItem[] }>(
          `/catalogs/religions${includeInactive ? '?include_inactive=true' : ''}`,
        )
      ).data,
    staleTime: 60_000,
  })
}

export function useCreateReligion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: CatalogItemFormValues) =>
      apiRequest<{ data: CatalogItem }>('/catalogs/religions', {
        method: 'POST',
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['catalogs', 'religions'] })
    },
  })
}

export function useUpdateReligion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: CatalogItemFormValues }) =>
      apiRequest<{ data: CatalogItem }>(`/catalogs/religions/${id}`, {
        method: 'PUT',
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['catalogs', 'religions'] })
    },
  })
}

export function useDeleteReligion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/catalogs/religions/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['catalogs', 'religions'] })
    },
  })
}
// ---- Schools ----

export function useSchools(params: {
  search?: string
  hamletId?: string
  schoolLevel?: string
  schoolType?: string
  isActive?: string
  page: number
  pageSize: number
  enabled?: boolean
}) {
  return useQuery({
    queryKey: ['schools', params],
    queryFn: () =>
      apiRequest<PaginatedResponse<School>>(
        `/catalogs/schools${buildQuery({
          search: params.search,
          hamlet_id: params.hamletId,
          school_level: params.schoolLevel,
          school_type: params.schoolType,
          is_active: params.isActive,
          page: params.page,
          page_size: params.pageSize,
        })}`,
      ),
    enabled: params.enabled ?? true,
  })
}

function schoolPayload(values: SchoolFormValues) {
  return {
    hamlet_id: values.hamlet_id || null,
    code: values.code,
    name: values.name,
    school_level: values.school_level,
    school_type: values.school_type,
    address_detail: values.address_detail || null,
    principal_name: null,
    phone: null,
    email: null,
    is_active: true,
    note: values.note || null,
  }
}

export function useCreateSchool() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: SchoolFormValues) =>
      apiRequest<{ data: School }>('/catalogs/schools', {
        method: 'POST',
        body: JSON.stringify(schoolPayload(values)),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['schools'] })
    },
  })
}

export function useUpdateSchool() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: SchoolFormValues }) =>
      apiRequest<{ data: School }>(`/catalogs/schools/${id}`, {
        method: 'PUT',
        body: JSON.stringify(schoolPayload(values)),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['schools'] })
    },
  })
}

export function useDeleteSchool() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/catalogs/schools/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['schools'] })
    },
  })
}

// ---- School Levels & School Types ----

export function useSchoolLevels(includeInactive = false, enabled = true) {
  return useQuery({
    queryKey: ['catalogs', 'school-levels', { includeInactive }],
    queryFn: async () =>
      (
        await apiRequest<{ data: CatalogItem[] }>(
          `/catalogs/school-levels${includeInactive ? '?include_inactive=true' : ''}`,
        )
      ).data,
    staleTime: 60_000,
    enabled,
  })
}

export function useCreateSchoolLevel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: SchoolCatalogItemFormValues) =>
      apiRequest<{ data: CatalogItem }>('/catalogs/school-levels', {
        method: 'POST',
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['catalogs', 'school-levels'] })
    },
  })
}

export function useUpdateSchoolLevel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: SchoolCatalogItemFormValues }) =>
      apiRequest<{ data: CatalogItem }>(`/catalogs/school-levels/${id}`, {
        method: 'PUT',
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['catalogs', 'school-levels'] })
    },
  })
}

export function useDeleteSchoolLevel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/catalogs/school-levels/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['catalogs', 'school-levels'] })
    },
  })
}

export function useSchoolTypes(includeInactive = false, enabled = true) {
  return useQuery({
    queryKey: ['catalogs', 'school-types', { includeInactive }],
    queryFn: async () =>
      (
        await apiRequest<{ data: CatalogItem[] }>(
          `/catalogs/school-types${includeInactive ? '?include_inactive=true' : ''}`,
        )
      ).data,
    staleTime: 60_000,
    enabled,
  })
}

export function useCreateSchoolType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: SchoolCatalogItemFormValues) =>
      apiRequest<{ data: CatalogItem }>('/catalogs/school-types', {
        method: 'POST',
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['catalogs', 'school-types'] })
    },
  })
}

export function useUpdateSchoolType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: SchoolCatalogItemFormValues }) =>
      apiRequest<{ data: CatalogItem }>(`/catalogs/school-types/${id}`, {
        method: 'PUT',
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['catalogs', 'school-types'] })
    },
  })
}

export function useDeleteSchoolType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/catalogs/school-types/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['catalogs', 'school-types'] })
    },
  })
}
