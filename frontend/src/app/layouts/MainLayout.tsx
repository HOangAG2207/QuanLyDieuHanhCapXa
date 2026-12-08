import { NavLink, Outlet } from 'react-router'

type NavItem = { to: string; label: string; disabled?: boolean }

const navItems: NavItem[] = [
  { to: '/', label: 'Tổng quan' },
  { to: '/residents', label: 'Dân cư - Hộ gia đình', disabled: true },
  { to: '/feedbacks', label: 'Phản ánh, kiến nghị', disabled: true },
  { to: '/users', label: 'Người dùng - Phân quyền', disabled: true },
]

export function MainLayout() {
  return (
    <div className="flex h-full">
      <aside className="w-64 shrink-0 bg-primary-700 text-white">
        <div className="border-b border-white/10 px-5 py-4">
          <p className="text-xs uppercase tracking-wide text-white/70">UBND xã</p>
          <p className="font-semibold">Quản lý điều hành</p>
        </div>
        <nav className="flex flex-col gap-1 p-3">
          {navItems.map((item) =>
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
        <header className="flex h-14 items-center border-b border-slate-200 bg-white px-6">
          <h1 className="text-base font-semibold">Hệ thống quản lý điều hành cấp xã</h1>
        </header>
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
