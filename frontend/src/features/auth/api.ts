import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../../lib/apiClient'
import { useAuthStore } from '../../stores/authStore'
import type {
  ChangePasswordFormValues,
  LoginFormValues,
  UpdateProfileFormValues,
} from './schemas'
import type { AuthTokensResponse, CaptchaResponse, UserProfile } from './types'

export function useCaptcha(enabled = true) {
  return useQuery({
    queryKey: ['auth', 'captcha'],
    enabled,
    queryFn: async () =>
      (await apiRequest<{ data: CaptchaResponse }>('/auth/captcha', { skipAuthRefresh: true }))
        .data,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
}

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession)

  return useMutation({
    mutationFn: async (values: LoginFormValues & { captcha_id: string }) =>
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

export function useUpdateProfile() {
  const qc = useQueryClient()
  const setUser = useAuthStore((s) => s.setUser)

  return useMutation({
    mutationFn: async (values: UpdateProfileFormValues) =>
      (
        await apiRequest<{ data: UserProfile }>('/auth/me', {
          method: 'PUT',
          body: JSON.stringify({
            full_name: values.full_name,
            email: values.email || null,
            phone: values.phone || null,
            position: values.position || null,
          }),
        })
      ).data,
    onSuccess: (profile) => {
      setUser(profile)
      void qc.invalidateQueries({ queryKey: ['auth', 'me'] })
    },
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (values: ChangePasswordFormValues) =>
      apiRequest<{ data: { message: string } }>('/auth/password', {
        method: 'PATCH',
        body: JSON.stringify({
          current_password: values.current_password,
          new_password: values.new_password,
        }),
      }),
  })
}
