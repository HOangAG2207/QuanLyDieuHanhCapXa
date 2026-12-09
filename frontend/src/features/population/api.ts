import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { apiRequest } from '../../lib/apiClient'
import type { PaginatedResponse } from '../org/types'
import type {
  RelationshipType,
  Household,
  HouseholdPayload,
  PopulationChange,
  PopulationChangePayload,
  Residence,
  ResidencePayload,
  Resident,
  ResidentFilters,
  ResidentPayload,
  ResidentWelfare,
  WelfarePayload,
  WelfareType,
} from './types'

function buildQuery(params: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

/** Everything that shows resident data; refreshed after any change in this module. */
function invalidatePopulation(qc: QueryClient) {
  for (const key of [
    ['residents'],
    ['households'],
    ['residences'],
    ['population-changes'],
    ['civil-registrations'],
    ['system', 'dashboard-stats'],
  ]) {
    void qc.invalidateQueries({ queryKey: key })
  }
}

function useInvalidatingMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => invalidatePopulation(qc) })
}

// ---- Catalogs used by the module ----

export function useWelfareTypes(includeInactive = false) {
  return useQuery({
    queryKey: ['catalogs', 'welfare-types', { includeInactive }],
    queryFn: async () =>
      (
        await apiRequest<{ data: WelfareType[] }>(
          `/catalogs/welfare-types${includeInactive ? '?include_inactive=true' : ''}`,
        )
      ).data,
    staleTime: 60_000,
  })
}

export type WelfareTypePayload = {
  code: string
  name: string
  has_level: boolean
  sort_order: number
  is_active: boolean
}

/** Catalog changes also refresh resident lists that show welfare names. */
export function useSaveWelfareType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: WelfareTypePayload }) =>
      apiRequest<{ data: WelfareType }>(id ? `/catalogs/welfare-types/${id}` : '/catalogs/welfare-types', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['catalogs', 'welfare-types'] })
      void qc.invalidateQueries({ queryKey: ['residents'] })
    },
  })
}

export function useDeleteWelfareType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/catalogs/welfare-types/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['catalogs', 'welfare-types'] }),
  })
}

export function useRelationshipTypes(includeInactive = false) {
  return useQuery({
    queryKey: ['catalogs', 'relationship-types', { includeInactive }],
    queryFn: async () =>
      (
        await apiRequest<{ data: RelationshipType[] }>(
          `/catalogs/relationship-types${includeInactive ? '?include_inactive=true' : ''}`,
        )
      ).data,
    staleTime: 10 * 60_000,
  })
}

export type RelationshipTypePayload = { code: string; name: string; sort_order: number; is_active: boolean }

/** Catalog changes also refresh household and resident views that show the relationship name. */
export function useSaveRelationshipType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: RelationshipTypePayload }) =>
      apiRequest<{ data: RelationshipType }>(
        id ? `/catalogs/relationship-types/${id}` : '/catalogs/relationship-types',
        { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['catalogs', 'relationship-types'] })
      void qc.invalidateQueries({ queryKey: ['households'] })
      void qc.invalidateQueries({ queryKey: ['residents'] })
    },
  })
}

export function useDeleteRelationshipType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/catalogs/relationship-types/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['catalogs', 'relationship-types'] }),
  })
}

// ---- Residents ----

export function useResidents(params: ResidentFilters & { page: number; pageSize: number }, enabled = true) {
  return useQuery({
    queryKey: ['residents', 'list', params],
    enabled,
    queryFn: () =>
      apiRequest<PaginatedResponse<Resident>>(
        `/residents${buildQuery({
          search: params.search,
          hamlet_id: params.hamletId,
          gender: params.gender,
          status: params.status,
          education_level: params.educationLevel,
          marital_status: params.maritalStatus,
          military_status: params.militaryStatus,
          welfare_type_id: params.welfareTypeId,
          is_party_member: params.isPartyMember,
          is_youth_union_member: params.isYouthUnionMember,
          min_age: params.minAge,
          max_age: params.maxAge,
          page: params.page,
          page_size: params.pageSize,
        })}`,
      ),
  })
}

export function useResident(id?: string | null) {
  return useQuery({
    queryKey: ['residents', 'detail', id],
    enabled: Boolean(id),
    queryFn: async () => (await apiRequest<{ data: Resident }>(`/residents/${id}`)).data,
  })
}

export function useCreateResident() {
  return useInvalidatingMutation((body: ResidentPayload) =>
    apiRequest<{ data: Resident }>('/residents', { method: 'POST', body: JSON.stringify(body) }),
  )
}

export function useUpdateResident() {
  return useInvalidatingMutation(({ id, body }: { id: string; body: ResidentPayload }) =>
    apiRequest<{ data: Resident }>(`/residents/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  )
}

export function useDeleteResident() {
  return useInvalidatingMutation((id: string) => apiRequest(`/residents/${id}`, { method: 'DELETE' }))
}

export function useSaveWelfare() {
  return useInvalidatingMutation(
    ({ residentId, welfareId, body }: { residentId: string; welfareId?: string; body: WelfarePayload }) =>
      apiRequest<{ data: ResidentWelfare }>(
        welfareId ? `/residents/${residentId}/welfares/${welfareId}` : `/residents/${residentId}/welfares`,
        { method: welfareId ? 'PUT' : 'POST', body: JSON.stringify(body) },
      ),
  )
}

export function useDeleteWelfare() {
  return useInvalidatingMutation(({ residentId, welfareId }: { residentId: string; welfareId: string }) =>
    apiRequest(`/residents/${residentId}/welfares/${welfareId}`, { method: 'DELETE' }),
  )
}

// ---- Households ----

export function useHouseholds(
  params: { search?: string; hamletId?: string; status?: string; povertyStatus?: string; page: number; pageSize: number },
  enabled = true,
) {
  return useQuery({
    queryKey: ['households', 'list', params],
    enabled,
    queryFn: () =>
      apiRequest<PaginatedResponse<Household>>(
        `/households${buildQuery({
          search: params.search,
          hamlet_id: params.hamletId,
          status: params.status,
          poverty_status: params.povertyStatus,
          page: params.page,
          page_size: params.pageSize,
        })}`,
      ),
  })
}

export function useHousehold(id?: string | null) {
  return useQuery({
    queryKey: ['households', 'detail', id],
    enabled: Boolean(id),
    queryFn: async () => (await apiRequest<{ data: Household }>(`/households/${id}`)).data,
  })
}

export function useSaveHousehold() {
  return useInvalidatingMutation(({ id, body }: { id?: string; body: HouseholdPayload }) =>
    apiRequest<{ data: Household }>(id ? `/households/${id}` : '/households', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(body),
    }),
  )
}

export function useDeleteHousehold() {
  return useInvalidatingMutation((id: string) => apiRequest(`/households/${id}`, { method: 'DELETE' }))
}

export function useAddHouseholdMember() {
  return useInvalidatingMutation(
    ({
      householdId,
      body,
    }: {
      householdId: string
      body: { resident_id: string; relationship_id: string; joined_at: string }
    }) =>
      apiRequest<{ data: Household }>(`/households/${householdId}/members`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
  )
}

export function useRemoveHouseholdMember() {
  return useInvalidatingMutation(
    ({ householdId, memberId, leftAt }: { householdId: string; memberId: string; leftAt?: string }) =>
      apiRequest<{ data: Household }>(
        `/households/${householdId}/members/${memberId}${buildQuery({ left_at: leftAt })}`,
        { method: 'DELETE' },
      ),
  )
}

// ---- Residences ----

export function useResidences(params: {
  search?: string
  hamletId?: string
  residentId?: string
  residenceType?: string
  status?: string
  page: number
  pageSize: number
}) {
  return useQuery({
    queryKey: ['residences', 'list', params],
    queryFn: () =>
      apiRequest<PaginatedResponse<Residence>>(
        `/residences${buildQuery({
          search: params.search,
          hamlet_id: params.hamletId,
          resident_id: params.residentId,
          residence_type: params.residenceType,
          status: params.status,
          page: params.page,
          page_size: params.pageSize,
        })}`,
      ),
  })
}

export function useSaveResidence() {
  return useInvalidatingMutation(({ id, body }: { id?: string; body: ResidencePayload }) =>
    apiRequest<{ data: Residence }>(id ? `/residences/${id}` : '/residences', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(body),
    }),
  )
}

export function useDeleteResidence() {
  return useInvalidatingMutation((id: string) => apiRequest(`/residences/${id}`, { method: 'DELETE' }))
}

// ---- Population changes ----

export function usePopulationChanges(params: {
  search?: string
  hamletId?: string
  residentId?: string
  changeType?: string
  fromDate?: string
  toDate?: string
  page: number
  pageSize: number
}) {
  return useQuery({
    queryKey: ['population-changes', 'list', params],
    queryFn: () =>
      apiRequest<PaginatedResponse<PopulationChange>>(
        `/population-changes${buildQuery({
          search: params.search,
          hamlet_id: params.hamletId,
          resident_id: params.residentId,
          change_type: params.changeType,
          from_date: params.fromDate,
          to_date: params.toDate,
          page: params.page,
          page_size: params.pageSize,
        })}`,
      ),
  })
}

export function useSavePopulationChange() {
  return useInvalidatingMutation(({ id, body }: { id?: string; body: PopulationChangePayload }) =>
    apiRequest<{ data: PopulationChange }>(id ? `/population-changes/${id}` : '/population-changes', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(body),
    }),
  )
}

export function useDeletePopulationChange() {
  return useInvalidatingMutation((id: string) =>
    apiRequest(`/population-changes/${id}`, { method: 'DELETE' }),
  )
}
