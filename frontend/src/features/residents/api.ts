import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../../lib/apiClient'
import type { PaginatedResponse } from '../org/types'
import type {
  AddMemberFormValues,
  CatalogItemFormValues,
  HamletFormValues,
  HouseholdFormValues,
  PopulationChangeFormValues,
  ResidenceFormValues,
  ResidentFormValues,
  SchoolCatalogItemFormValues,
  SchoolFormValues,
} from './schemas'
import type {
  CatalogItem,
  Hamlet,
  Household,
  PopulationChange,
  Residence,
  Resident,
  School,
} from './types'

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
  unscoped?: boolean
  page: number
  pageSize: number
}) {
  return useQuery({
    queryKey: ['hamlets', params],
    queryFn: () =>
      apiRequest<PaginatedResponse<Hamlet>>(
        `/hamlets${buildQuery({
          search: params.search,
          level: params.level,
          parent_id: params.parentId,
          unscoped: params.unscoped ? 'true' : undefined,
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

export function useRelationshipTypes() {
  return useQuery({
    queryKey: ['catalogs', 'relationship-types'],
    queryFn: async () =>
      (await apiRequest<{ data: CatalogItem[] }>('/catalogs/relationship-types')).data,
    staleTime: 10 * 60_000,
  })
}

// ---- Residents ----

export function useResidents(params: {
  search?: string
  hamletId?: string
  gender?: string
  status?: string
  vitalEvent?: string
  minAge?: number
  maxAge?: number
  page: number
  pageSize: number
}) {
  return useQuery({
    queryKey: ['residents', params],
    queryFn: () =>
      apiRequest<PaginatedResponse<Resident>>(
        `/residents${buildQuery({
          search: params.search,
          hamlet_id: params.hamletId,
          gender: params.gender,
          status: params.status,
          vital_event: params.vitalEvent,
          min_age: params.minAge,
          max_age: params.maxAge,
          page: params.page,
          page_size: params.pageSize,
        })}`,
      ),
  })
}

export function useResidentDetail(id?: string) {
  return useQuery({
    queryKey: ['residents', 'detail', id],
    queryFn: async () => (await apiRequest<{ data: Resident }>(`/residents/${id}`)).data,
    enabled: Boolean(id),
  })
}

function residentPayload(values: ResidentFormValues) {
  return {
    hamlet_id: values.hamlet_id || null,
    personal_id: values.personal_id || null,
    full_name: values.full_name,
    date_of_birth: values.date_of_birth,
    gender: values.gender,
    ethnicity_id: values.ethnicity_id || null,
    religion_id: values.religion_id || null,
    hometown: values.hometown || null,
    phone: values.phone || null,
    occupation: values.occupation || null,
    status: 'active',
    father_resident_id: values.father_resident_id || null,
    mother_resident_id: values.mother_resident_id || null,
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
      void qc.invalidateQueries({ queryKey: ['system', 'dashboard-stats'] })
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
      void qc.invalidateQueries({ queryKey: ['system', 'dashboard-stats'] })
    },
  })
}

export function useDeleteResident() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/residents/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['residents'] })
      void qc.invalidateQueries({ queryKey: ['system', 'dashboard-stats'] })
    },
  })
}

// ---- Households ----

export function useHouseholds(params: {
  search?: string
  hamletId?: string
  status?: string
  page: number
  pageSize: number
}) {
  return useQuery({
    queryKey: ['households', params],
    queryFn: () =>
      apiRequest<PaginatedResponse<Household>>(
        `/households${buildQuery({
          search: params.search,
          hamlet_id: params.hamletId,
          status: params.status,
          page: params.page,
          page_size: params.pageSize,
        })}`,
      ),
  })
}

export function useHouseholdDetail(id: string | null) {
  return useQuery({
    queryKey: ['households', 'detail', id],
    enabled: Boolean(id),
    queryFn: async () => (await apiRequest<{ data: Household }>(`/households/${id}`)).data,
  })
}

export function useCreateHousehold() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: HouseholdFormValues) =>
      apiRequest<{ data: Household }>('/households', {
        method: 'POST',
        body: JSON.stringify({
          household_code: values.household_code,
          hamlet_id: values.hamlet_id,
          address_detail: values.address_detail,
          head_resident_id: values.head_resident_id || null,
          status: values.status,
          note: values.note || null,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['households'] })
      void qc.invalidateQueries({ queryKey: ['system', 'dashboard-stats'] })
    },
  })
}

export function useUpdateHousehold() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: HouseholdFormValues }) =>
      apiRequest<{ data: Household }>(`/households/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          household_code: values.household_code,
          hamlet_id: values.hamlet_id,
          address_detail: values.address_detail,
          head_resident_id: values.head_resident_id || null,
          status: values.status,
          note: values.note || null,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['households'] })
      void qc.invalidateQueries({ queryKey: ['system', 'dashboard-stats'] })
    },
  })
}

export function useDeleteHousehold() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/households/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['households'] })
      void qc.invalidateQueries({ queryKey: ['system', 'dashboard-stats'] })
    },
  })
}

export function useAddHouseholdMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ householdId, values }: { householdId: string; values: AddMemberFormValues }) =>
      apiRequest<{ data: Household }>(`/households/${householdId}/members`, {
        method: 'POST',
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['households'] })
    },
  })
}

export function useRemoveHouseholdMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ householdId, memberId }: { householdId: string; memberId: string }) =>
      apiRequest<{ data: Household }>(`/households/${householdId}/members/${memberId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['households'] })
    },
  })
}

// ---- Residences ----

export function useResidences(params: {
  search?: string
  hamletId?: string
  residenceType?: string
  status?: string
  page: number
  pageSize: number
}) {
  return useQuery({
    queryKey: ['residences', params],
    queryFn: () =>
      apiRequest<PaginatedResponse<Residence>>(
        `/residences${buildQuery({
          search: params.search,
          hamlet_id: params.hamletId,
          residence_type: params.residenceType,
          status: params.status,
          page: params.page,
          page_size: params.pageSize,
        })}`,
      ),
  })
}

export function useCreateResidence() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: ResidenceFormValues) =>
      apiRequest<{ data: Residence }>('/residences', {
        method: 'POST',
        body: JSON.stringify({
          resident_id: values.resident_id,
          household_id: values.household_id || null,
          hamlet_id: values.hamlet_id,
          residence_type: values.residence_type,
          address_detail: values.address_detail,
          start_date: values.start_date,
          end_date: values.residence_type === 'permanent' ? null : values.end_date || null,
          status: values.status,
          reason: values.reason || null,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['residences'] })
      void qc.invalidateQueries({ queryKey: ['system', 'dashboard-stats'] })
    },
  })
}

export function useUpdateResidence() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: ResidenceFormValues }) =>
      apiRequest<{ data: Residence }>(`/residences/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          household_id: values.household_id || null,
          hamlet_id: values.hamlet_id,
          residence_type: values.residence_type,
          address_detail: values.address_detail,
          start_date: values.start_date,
          end_date: values.residence_type === 'permanent' ? null : values.end_date || null,
          status: values.status,
          reason: values.reason || null,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['residences'] })
      void qc.invalidateQueries({ queryKey: ['system', 'dashboard-stats'] })
    },
  })
}

export function useDeleteResidence() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/residences/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['residences'] })
      void qc.invalidateQueries({ queryKey: ['system', 'dashboard-stats'] })
    },
  })
}

// ---- Population Changes ----

export function usePopulationChanges(params: {
  search?: string
  hamletId?: string
  changeType?: string
  page: number
  pageSize: number
}) {
  return useQuery({
    queryKey: ['population-changes', params],
    queryFn: () =>
      apiRequest<PaginatedResponse<PopulationChange>>(
        `/population-changes${buildQuery({
          search: params.search,
          hamlet_id: params.hamletId,
          change_type: params.changeType,
          page: params.page,
          page_size: params.pageSize,
        })}`,
      ),
  })
}

export type CreatePopulationChangePayload = {
  resident_id?: string
  household_id?: string
  change_type: PopulationChangeFormValues['change_type']
  effective_date: string
  reference_no?: string
  note?: string
  new_resident?: ResidentFormValues
  register_permanent?: boolean
  new_head_resident_id?: string
}

export function useCreatePopulationChange() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: CreatePopulationChangePayload) =>
      apiRequest<{ data: PopulationChange }>('/population-changes', {
        method: 'POST',
        body: JSON.stringify({
          resident_id: values.resident_id || null,
          household_id: values.household_id || null,
          change_type: values.change_type,
          effective_date: values.effective_date,
          reference_no: values.reference_no || null,
          note: values.note || null,
          new_resident: values.new_resident ? residentPayload(values.new_resident) : null,
          register_permanent: Boolean(values.register_permanent),
          new_head_resident_id: values.new_head_resident_id || null,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['population-changes'] })
      void qc.invalidateQueries({ queryKey: ['residents'] })
      void qc.invalidateQueries({ queryKey: ['households'] })
      void qc.invalidateQueries({ queryKey: ['residences'] })
      void qc.invalidateQueries({ queryKey: ['system', 'dashboard-stats'] })
    },
  })
}

export function useUpdatePopulationChange() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: PopulationChangeFormValues }) =>
      apiRequest<{ data: PopulationChange }>(`/population-changes/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          resident_id: values.resident_id,
          household_id: values.household_id || null,
          change_type: values.change_type,
          effective_date: values.effective_date,
          reference_no: values.reference_no || null,
          note: values.note || null,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['population-changes'] })
      void qc.invalidateQueries({ queryKey: ['residents'] })
      void qc.invalidateQueries({ queryKey: ['system', 'dashboard-stats'] })
    },
  })
}

export function useDeletePopulationChange() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/population-changes/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['population-changes'] })
      void qc.invalidateQueries({ queryKey: ['residents'] })
      void qc.invalidateQueries({ queryKey: ['system', 'dashboard-stats'] })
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
