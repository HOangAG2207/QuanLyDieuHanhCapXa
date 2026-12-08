import { useQuery } from '@tanstack/react-query'
import { apiRequest } from '../../lib/apiClient'
import type { HealthStatus } from './types'

export function useHealth() {
  return useQuery({
    queryKey: ['system', 'health'],
    queryFn: async () => (await apiRequest<{ data: HealthStatus }>('/health')).data,
    refetchInterval: 30_000,
  })
}
