import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useLogout } from '../../features/auth/api'
import { ChangePasswordModal } from '../../features/auth/components/ChangePasswordModal'
import { useAuthStore } from '../../stores/authStore'

type NavItem = {
  to: string
  label: string
  icon: ReactNode
  permission?: string
  anyPermissions?: string[]
  role?: string
  disabled?: boolean
}

type NavGroup = {
  id: string
  title: string
  items: NavItem[]
}

const SIDEBAR_STORAGE_KEY = 'qlxa_sidebar_collapsed'

const WEEKDAYS_VN = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
]

function HeaderClock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const pad = (n: number) => String(n).padStart(2, '0')
  const timeText = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
  const dateText = `${WEEKDAYS_VN[now.getDay()]}, ${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="hidden size-8 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-700 sm:flex">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      </span>
      <div className="min-w-0 leading-tight">
        <p className="font-mono text-[15px] font-bold tracking-tight text-slate-800 tabular-nums">
          {timeText}
        </p>
        <p className="truncate text-[11px] font-medium text-slate-500">{dateText}</p>
      </div>
    </div>
  )
}

const navGroups: NavGroup[] = [
  {
    id: 'general',
    title: 'Chung',
    items: [
      {
        to: '/',
        label: 'Tổng quan',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <rect width="7" height="9" x="3" y="3" rx="1" />
            <rect width="7" height="5" x="14" y="3" rx="1" />
            <rect width="7" height="9" x="14" y="12" rx="1" />
            <rect width="7" height="5" x="3" y="16" rx="1" />
          </svg>
        ),
      },
    ],
  },
  {
    id: 'catalogs',
    title: 'Danh mục chung',
    items: [
      {
        to: '/areas',
        label: 'Đơn vị hành chính',
        permission: 'areas:read',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
            <circle cx="12" cy="10" r="3" />
          </svg>
        ),
      },
      {
        to: '/catalogs/ethnicities',
        label: 'Dân tộc',
        permission: 'ethnicities:read',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
            <path d="M2 12h20" />
          </svg>
        ),
      },
      {
        to: '/catalogs/religions',
        label: 'Tôn giáo',
        permission: 'religions:read',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20" />
          </svg>
        ),
      },
      {
        to: '/catalogs/schools',
        label: 'Trường học',
        anyPermissions: ['schools:read', 'school_levels:read', 'school_types:read'],
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
            <path d="M6 12v5c3 3 9 3 12 0v-5" />
          </svg>
        ),
      },
      {
        to: '/catalogs/welfare-types',
        label: 'Diện an sinh xã hội',
        permission: 'welfare_types:read',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
          </svg>
        ),
      },
      {
        to: '/catalogs/relationship-types',
        label: 'Quan hệ với chủ hộ',
        permission: 'relationship_types:read',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
    ],
  },
  {
    id: 'population',
    title: 'Cư dân – Hộ gia đình',
    items: [
      {
        to: '/residents',
        label: 'Nhân khẩu',
        permission: 'residents:read',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
      {
        to: '/households',
        label: 'Hộ gia đình',
        permission: 'households:read',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
            <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          </svg>
        ),
      },
      {
        to: '/residences',
        label: 'Cư trú',
        permission: 'residences:read',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <rect width="18" height="14" x="3" y="5" rx="2" />
            <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
          </svg>
        ),
      },
      {
        to: '/population-changes',
        label: 'Biến động dân cư',
        permission: 'population_changes:read',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <path d="m16 3 4 4-4 4" />
            <path d="M20 7H4" />
            <path d="m8 21-4-4 4-4" />
            <path d="M4 17h16" />
          </svg>
        ),
      },
    ],
  },
  {
    id: 'civil-status',
    title: 'Tư pháp – Hộ tịch',
    items: [
      {
        to: '/civil-registrations',
        label: 'Sổ hộ tịch',
        permission: 'civil_registrations:read',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
            <path d="M14 2v4a2 2 0 0 0 2 2h4" />
            <path d="m9 15 2 2 4-4" />
          </svg>
        ),
      },
    ],
  },
  {
    id: 'admin',
    title: 'Quản trị hệ thống',
    items: [
      {
        to: '/users',
        label: 'Người dùng - Phân quyền',
        permission: 'users:read',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
            <path d="m9 12 2 2 4-4" />
          </svg>
        ),
      },
      {
        to: '/audit-logs',
        label: 'Nhật ký hệ thống',
        permission: 'audit_logs:read',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <path d="M14 2v6h6" />
            <path d="M8 13h8" />
            <path d="M8 17h5" />
          </svg>
        ),
      },
      {
        to: '/settings',
        label: 'Cấu hình giao diện',
        permission: 'settings:update',
        icon: (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4.5 shrink-0"
          >
            <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        ),
      },
    ],
  },
]

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function readInitialCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function MainLayout() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const hasPermission = useAuthStore((s) => s.hasPermission)
  const logoutMutation = useLogout()

  const [desktopCollapsed, setDesktopCollapsed] = useState<boolean>(readInitialCollapsed)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [pwdModalOpen, setPwdModalOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const toggleDesktopSidebar = () => {
    setDesktopCollapsed((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0')
      } catch {
        // Ignore storage quota / private mode errors
      }
      return next
    })
  }

  useEffect(() => {
    if (!mobileOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [mobileOpen])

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

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          (!item.permission || hasPermission(item.permission)) &&
          (!item.anyPermissions || item.anyPermissions.some((p) => hasPermission(p))) &&
          (!item.role || (user?.roles.includes(item.role) ?? false)),
      ),
    }))
    .filter((group) => group.items.length > 0)

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSettled: () => {
        setMenuOpen(false)
        setMobileOpen(false)
        void navigate('/login', { replace: true })
      },
    })
  }

  const renderNavGroups = (options: { hidden?: boolean; onItemClick?: () => void }) => (
    <nav className="sidebar-scroll flex-1 space-y-4 overflow-y-auto p-3">
      {visibleGroups.map((group) => (
        <div key={group.id} className="space-y-1">
          <p className="px-2.5 pt-1 pb-0.5 text-[11px] font-semibold tracking-wider text-amber-300/80 uppercase">
            {group.title}
          </p>

          <div className="flex flex-col gap-0.5">
            {group.items.map((item, itemIdx) => {
              const hasNext = itemIdx < group.items.length - 1
              return (
                <div key={item.to} className="relative">
                  {hasNext ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-[29px] left-[18.5px] h-[16px] w-px bg-white/20"
                    />
                  ) : null}
                  {item.disabled ? (
                    <span
                      className="flex cursor-not-allowed items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-white/40"
                      title="Sắp có"
                    >
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </span>
                  ) : (
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      tabIndex={options.hidden ? -1 : undefined}
                      onClick={options.onItemClick}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                          isActive
                            ? 'bg-white/15 font-medium text-white shadow-xs'
                            : 'text-white/85 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </nav>
  )

  const renderSidebarFooter = (options: { hidden?: boolean; onItemClick?: () => void }) => (
    <div className="shrink-0 border-t border-white/10 p-3">
      <NavLink
        to="/guide"
        end
        tabIndex={options.hidden ? -1 : undefined}
        onClick={options.onItemClick}
        className={({ isActive }) =>
          `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${
            isActive
              ? 'bg-white/15 font-medium text-white shadow-xs'
              : 'text-white/85 hover:bg-white/10 hover:text-white'
          }`
        }
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4.5 shrink-0"
          aria-hidden="true"
        >
          <path d="M12 7v14" />
          <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
        </svg>
        <span className="truncate">Hướng dẫn</span>
      </NavLink>
    </div>
  )

  return (
    <div className="flex h-full">
      {/* Desktop Sidebar (>= lg): slides smoothly between w-64 and fully hidden w-0 */}
      <aside
        aria-hidden={desktopCollapsed}
        className={`hidden shrink-0 overflow-hidden bg-primary-700 text-white transition-[width] duration-200 lg:block ${
          desktopCollapsed ? 'w-0' : 'w-64'
        }`}
      >
        <div className="flex h-full w-64 flex-col">
          <div className="flex h-14 items-center gap-2.5 border-b border-white/10 px-4">
            <img
              src="/dxcenter-logo.png"
              alt="Logo trung tâm"
              className="size-9 shrink-0 rounded-lg bg-white/95 object-contain p-0.5 shadow-xs"
            />
            <div className="min-w-0">
              <p className="truncate text-xs text-white/75">Hệ thống</p>
              <p className="truncate text-[13px] font-bold tracking-wide uppercase">
                Quản lý điều hành
              </p>
            </div>
          </div>
          {renderNavGroups({ hidden: desktopCollapsed })}
          {renderSidebarFooter({ hidden: desktopCollapsed })}
        </div>
      </aside>

      {/* Mobile & Small Tablet Drawer (< lg) */}
      <div
        aria-hidden={!mobileOpen}
        onClick={() => setMobileOpen(false)}
        className={`fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[1px] transition-opacity duration-200 lg:hidden ${
          mobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />
      <aside
        aria-label="Thanh điều hướng"
        aria-hidden={!mobileOpen}
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-primary-700 text-white shadow-2xl transition-transform duration-200 lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between gap-2 border-b border-white/10 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/dxcenter-logo.png"
              alt="Logo trung tâm"
              className="size-9 shrink-0 rounded-lg bg-white/95 object-contain p-0.5 shadow-xs"
            />
            <div className="min-w-0">
              <p className="truncate text-xs text-white/75">Hệ thống</p>
              <p className="truncate text-[13px] font-bold tracking-wide uppercase">
                Quản lý điều hành
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            tabIndex={mobileOpen ? undefined : -1}
            aria-label="Đóng thanh điều hướng"
            title="Đóng thanh điều hướng"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="size-4.5"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
        {renderNavGroups({ hidden: !mobileOpen, onItemClick: () => setMobileOpen(false) })}
        {renderSidebarFooter({ hidden: !mobileOpen, onItemClick: () => setMobileOpen(false) })}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {/* Mobile/Tablet Drawer Trigger (< lg) */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              title="Mở thanh điều hướng"
              aria-label="Mở thanh điều hướng"
              aria-expanded={mobileOpen}
              className="flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:outline-none lg:hidden"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="size-5"
              >
                <line x1="4" x2="20" y1="6" y2="6" />
                <line x1="4" x2="20" y1="12" y2="12" />
                <line x1="4" x2="20" y1="18" y2="18" />
              </svg>
            </button>

            {/* Desktop Sidebar Collapse/Expand Toggle (>= lg) */}
            <button
              type="button"
              onClick={toggleDesktopSidebar}
              title={desktopCollapsed ? 'Hiện thanh điều hướng' : 'Ẩn thanh điều hướng'}
              aria-label={desktopCollapsed ? 'Hiện thanh điều hướng' : 'Ẩn thanh điều hướng'}
              aria-expanded={!desktopCollapsed}
              className="hidden size-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:outline-none lg:flex"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="size-5"
              >
                {desktopCollapsed ? (
                  <>
                    <rect width="18" height="18" x="3" y="3" rx="2" />
                    <path d="M9 3v18" />
                    <path d="m14 9 3 3-3 3" />
                  </>
                ) : (
                  <>
                    <rect width="18" height="18" x="3" y="3" rx="2" />
                    <path d="M9 3v18" />
                    <path d="m16 15-3-3 3-3" />
                  </>
                )}
              </svg>
            </button>

            <HeaderClock />
          </div>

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

                  <div className="space-y-0.5 p-1">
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
                      <span>Thông tin cá nhân</span>
                    </Link>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false)
                        setPwdModalOpen(true)
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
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
                        className="size-4 text-amber-500"
                      >
                        <path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4" />
                        <path d="m21 2-9.6 9.6" />
                        <circle cx="7.5" cy="15.5" r="5.5" />
                      </svg>
                      <span>Đổi mật khẩu</span>
                    </button>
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

      <ChangePasswordModal open={pwdModalOpen} onClose={() => setPwdModalOpen(false)} />
    </div>
  )
}
