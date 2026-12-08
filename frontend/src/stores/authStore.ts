import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AuthTokensResponse, UserProfile } from '../features/auth/types'

type AuthState = {
  accessToken: string | null
  refreshToken: string | null
  user: UserProfile | null
  setSession: (session: AuthTokensResponse) => void
  setUser: (user: UserProfile) => void
  clearSession: () => void
  hasPermission: (permission: string) => boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      setSession: (session) =>
        set({
          accessToken: session.access_token,
          refreshToken: session.refresh_token,
          user: session.user,
        }),
      setUser: (user) => set({ user }),
      clearSession: () => set({ accessToken: null, refreshToken: null, user: null }),
      hasPermission: (permission) => get().user?.permissions.includes(permission) ?? false,
    }),
    {
      name: 'qldh_auth',
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        user: state.user,
      }),
    },
  ),
)
