import { Navigate, Outlet, useLocation } from 'react-router'
import { useMe } from '../features/auth/api'
import { usePermissionSync } from '../features/auth/usePermissionSync'
import { useAuthStore } from '../stores/authStore'

export function ProtectedRoute() {
  const location = useLocation()
  const accessToken = useAuthStore((s) => s.accessToken)
  const user = useAuthStore((s) => s.user)

  // Keep user profile & permissions fresh and synchronized in real time via SSE.
  const { isPending } = useMe(Boolean(accessToken))
  usePermissionSync(Boolean(accessToken))

  if (!accessToken) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (!user && isPending) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">
        Đang tải thông tin phiên đăng nhập...
      </div>
    )
  }

  return <Outlet />
}
