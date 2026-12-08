import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../../lib/apiClient'
import { useAuthStore } from '../../stores/authStore'
import type { LoginFormValues } from './schemas'
import type { AuthTokensResponse, UserProfile } from './types'

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession)

  return useMutation({
    mutationFn: async (values: LoginFormValues) =>
      (
        await apiRequest<{ data: AuthTokensResponse }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify(values),
          skipAuthRefresh: true,
        })
      ).data,
    onSuccess: (data) => {
      setSession(data)
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  const clearSession = useAuthStore((s) => s.clearSession)

  return useMutation({
    mutationFn: async () => {
      const refreshToken = useAuthStore.getState().refreshToken
      if (!refreshToken) return
      await apiRequest('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refresh_token: refreshToken }),
        skipAuthRefresh: true,
      }).catch(() => undefined)
    },
    onSettled: () => {
      clearSession()
      queryClient.clear()
    },
  })
}

export function useMe(enabled: boolean) {
  const setUser = useAuthStore((s) => s.setUser)

  return useQuery({
    queryKey: ['auth', 'me'],
    enabled,
    queryFn: async () => {
      const profile = (await apiRequest<{ data: UserProfile }>('/auth/me')).data
      setUser(profile)
      return profile
    },
    retry: false,
  })
}
