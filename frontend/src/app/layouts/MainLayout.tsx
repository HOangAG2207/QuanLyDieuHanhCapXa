import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { Button } from '../../components/ui/Button'
import { useLogout } from '../../features/auth/api'
import { useAuthStore } from '../../stores/authStore'

type NavItem = {
  to: string
  label: string
  permission?: string
  role?: string
  disabled?: boolean
}

const navItems: NavItem[] = [
  { to: '/', label: 'Tổng quan' },
  { to: '/residents', label: 'Dân cư - Hộ gia đình', permission: 'residents:read' },
  { to: '/users', label: 'Người dùng - Phân quyền', permission: 'users:read' },
  { to: '/audit-logs', label: 'Nhật ký hệ thống', permission: 'audit_logs:read' },
  { to: '/settings', label: 'Cấu hình giao diện', role: 'admin' },
]

export function MainLayout() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const hasPermission = useAuthStore((s) => s.hasPermission)
  const logoutMutation = useLogout()

  const visibleNavItems = navItems.filter(
    (item) =>
      (!item.permission || hasPermission(item.permission)) &&
      (!item.role || (user?.roles.includes(item.role) ?? false)),
  )

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSettled: () => {
        void navigate('/login', { replace: true })
      },
    })
  }

  return (
    <div className="flex h-full">
      <aside className="w-64 shrink-0 bg-primary-700 text-white">
        <div className="border-b border-white/10 px-5 py-4">
          <p className="text-xs tracking-wide text-white/70 uppercase">UBND xã</p>
          <p className="font-semibold">Quản lý điều hành</p>
        </div>
        <nav className="flex flex-col gap-1 p-3">
          {visibleNavItems.map((item) =>
            item.disabled ? (
              <span
                key={item.to}
                className="cursor-not-allowed rounded-md px-3 py-2 text-sm text-white/40"
                title="Sắp có"
              >
                {item.label}
              </span>
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                end
                className={({ isActive }) =>
                  `rounded-md px-3 py-2 text-sm transition-colors ${
                    isActive ? 'bg-white/15 font-medium' : 'hover:bg-white/10'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ),
          )}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-6">
          <h1 className="text-base font-semibold">Hệ thống quản lý điều hành cấp xã</h1>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/profile"
                title="Xem và cập nhật thông tin cá nhân"
                className="rounded-md px-2.5 py-1 text-right transition-colors hover:bg-slate-100"
              >
                <p className="text-sm font-medium text-slate-800">{user.full_name}</p>
                <p className="text-xs text-slate-500">
                  {user.department_name ?? user.roles.join(', ')}
                </p>
              </Link>
            ) : null}
            <Button
              variant="secondary"
              onClick={handleLogout}
              loading={logoutMutation.isPending}
            >
              Đăng xuất
            </Button>
          </div>
        </header>
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
