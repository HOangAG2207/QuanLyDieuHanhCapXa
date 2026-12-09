import { create } from 'zustand'
import type { AuthTokensResponse, UserProfile } from '../features/auth/types'

// Remove any legacy token payload left in localStorage from previous versions.
try {
  window.localStorage.removeItem('qldh_auth')
} catch {
  // Ignore storage access errors in restricted environments
}

type AuthState = {
  accessToken: string | null
  user: UserProfile | null
  bootstrapped: boolean
  setSession: (session: AuthTokensResponse) => void
  setUser: (user: UserProfile) => void
  clearSession: () => void
  hasPermission: (permission: string) => boolean
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  accessToken: null,
  user: null,
  bootstrapped: false,
  setSession: (session) =>
    set({
      accessToken: session.access_token,
      user: session.user,
      bootstrapped: true,
    }),
  setUser: (user) => set({ user }),
  clearSession: () => set({ accessToken: null, user: null, bootstrapped: true }),
  hasPermission: (permission) => {
    const user = get().user
    if (!user) return false
    if (user.roles.includes('superAdmin')) return true
    return user.permissions.includes(permission)
  },
}))

/**
 * Only the system administrator sees whether catalog entries are active: other users
 * see active entries only, with no status column, filter or checkbox.
 */
export const selectIsSuperAdmin = (s: { user: { roles: string[] } | null }) =>
  s.user?.roles.includes('superAdmin') ?? false
