import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../../lib/apiClient'
import type { PaginatedResponse } from '../org/types'
import type { CivilFilters, CivilRegistration, CivilRegistrationPayload } from './types'

function buildQuery(params: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

/** A registration can create or change residents, households and residences. */
function useInvalidateAll() {
  const qc = useQueryClient()
  return () => {
    for (const key of [
      ['civil-registrations'],
      ['residents'],
      ['households'],
      ['residences'],
      ['population-changes'],
      ['system', 'dashboard-stats'],
    ]) {
      void qc.invalidateQueries({ queryKey: key })
    }
  }
}

export function useCivilRegistrations(params: CivilFilters, enabled = true) {
  return useQuery({
    queryKey: ['civil-registrations', 'list', params],
    enabled,
    queryFn: () =>
      apiRequest<PaginatedResponse<CivilRegistration>>(
        `/civil-registrations${buildQuery({
          search: params.search,
          registration_type: params.registrationType,
          hamlet_id: params.hamletId,
          resident_id: params.residentId,
          from_date: params.fromDate,
          to_date: params.toDate,
          page: params.page,
          page_size: params.pageSize,
        })}`,
      ),
  })
}

export function useCivilRegistration(id: string | null) {
  return useQuery({
    queryKey: ['civil-registrations', 'detail', id],
    enabled: Boolean(id),
    queryFn: async () => (await apiRequest<{ data: CivilRegistration }>(`/civil-registrations/${id}`)).data,
  })
}

export function useSaveCivilRegistration() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: async ({ id, body }: { id?: string; body: CivilRegistrationPayload }) =>
      (
        await apiRequest<{ data: CivilRegistration }>(id ? `/civil-registrations/${id}` : '/civil-registrations', {
          method: id ? 'PUT' : 'POST',
          body: JSON.stringify(body),
        })
      ).data,
    onSuccess: invalidate,
  })
}

export function useDeleteCivilRegistration() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/civil-registrations/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })
}
