import { useState } from 'react'
import { useAuthStore } from '../../../stores/authStore'
import { RoleTab } from '../components/RoleTab'
import { UserTab } from '../components/UserTab'

type TabKey = 'users' | 'roles'

export function OrgManagementPage() {
  const canReadUsers = useAuthStore((s) => s.hasPermission('users:read'))
  const canReadRoles = useAuthStore((s) => s.hasPermission('roles:read'))
  const [tab, setTab] = useState<TabKey>(canReadUsers ? 'users' : 'roles')

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Người dùng – Phân quyền</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Quản lý tài khoản cán bộ và cấu hình vai trò, quyền truy cập hệ thống.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {canReadUsers ? (
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === 'users'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Người dùng
          </button>
        ) : null}
        {canReadRoles ? (
          <button
            type="button"
            onClick={() => setTab('roles')}
            className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === 'roles'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Vai trò &amp; Phân quyền
          </button>
        ) : null}
      </div>

      {tab === 'users' && canReadUsers ? <UserTab /> : null}
      {tab === 'roles' && canReadRoles ? <RoleTab /> : null}
    </div>
  )
}
