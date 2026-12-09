import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useMe } from '../features/auth/api'
import { usePermissionSync } from '../features/auth/usePermissionSync'
import { refreshAccessToken } from '../lib/apiClient'
import { useAuthStore } from '../stores/authStore'

export function ProtectedRoute() {
  const location = useLocation()
  const accessToken = useAuthStore((s) => s.accessToken)
  const user = useAuthStore((s) => s.user)
  const bootstrapped = useAuthStore((s) => s.bootstrapped)

  // Restore in-memory accessToken from the HttpOnly refresh cookie on page reload (F5).
  useEffect(() => {
    if (!accessToken && !bootstrapped) {
      void refreshAccessToken()
    }
  }, [accessToken, bootstrapped])

  // Keep user profile & permissions fresh and synchronized in real time via SSE.
  const { isPending } = useMe(Boolean(accessToken))
  usePermissionSync(Boolean(accessToken))

  if (!bootstrapped) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Đang khôi phục phiên đăng nhập...
      </div>
    )
  }

  if (!accessToken) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (!user && isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Đang tải thông tin phiên đăng nhập...
      </div>
    )
  }

  return <Outlet />
}
