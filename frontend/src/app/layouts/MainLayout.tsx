import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function MainLayout() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const hasPermission = useAuthStore((s) => s.hasPermission)
  const logoutMutation = useLogout()

  const [menuOpen, setMenuOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return

    const handleMouseDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  const visibleNavItems = navItems.filter(
    (item) =>
      (!item.permission || hasPermission(item.permission)) &&
      (!item.role || (user?.roles.includes(item.role) ?? false)),
  )

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSettled: () => {
        setMenuOpen(false)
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

          {user ? (
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:outline-none"
              >
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-600 text-xs font-semibold text-white"
                >
                  {getInitials(user.full_name)}
                </span>
                <div className="hidden text-right sm:block">
                  <p className="text-sm leading-tight font-medium text-slate-800">
                    {user.full_name}
                  </p>
                  <p className="text-xs leading-tight text-slate-500">
                    {user.department_name ?? user.roles.join(', ')}
                  </p>
                </div>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className={`size-4 text-slate-400 transition-transform duration-150 ${
                    menuOpen ? 'rotate-180' : ''
                  }`}
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {menuOpen ? (
                <div
                  role="menu"
                  aria-label="Menu tài khoản"
                  className="absolute right-0 z-30 mt-2 w-60 origin-top-right rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg ring-1 ring-slate-900/5"
                >
                  <div className="border-b border-slate-100 px-3.5 py-2.5">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {user.full_name}
                    </p>
                    <p className="truncate text-xs text-slate-500">@{user.username}</p>
                  </div>

                  <div className="p-1">
                    <Link
                      to="/profile"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        className="size-4 text-slate-400"
                      >
                        <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                      <span>Thông tin cá nhân &amp; Đổi mật khẩu</span>
                    </Link>
                  </div>

                  <div className="border-t border-slate-100 p-1">
                    <button
                      type="button"
                      role="menuitem"
                      disabled={logoutMutation.isPending}
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        className="size-4"
                      >
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" x2="9" y1="12" y2="12" />
                      </svg>
                      <span>{logoutMutation.isPending ? 'Đang đăng xuất...' : 'Đăng xuất'}</span>
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </header>
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
