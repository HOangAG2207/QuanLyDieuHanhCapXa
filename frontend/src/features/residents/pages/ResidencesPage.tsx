import { useState, type ReactNode } from 'react'
import { Badge } from '../../../components/ui/Badge'
import { useAuthStore } from '../../../stores/authStore'
import { useDashboardStats } from '../../system/api'
import { ResidenceTab } from '../components/ResidenceTab'
import type { ResidenceType } from '../types'

type ResidenceTabItem = {
  key: ResidenceType
  label: string
  count?: number
  icon: ReactNode
}

export function ResidencesPage() {
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.roles.includes('superAdmin') ?? false
  const managedHamlets = user?.managed_hamlets ?? []
  const canRead = useAuthStore((s) => s.hasPermission('residences:read'))
  const { data: stats } = useDashboardStats()
  const [tab, setTab] = useState<ResidenceType>('permanent')

  if (!canRead) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        Bạn chưa được cấp quyền xem phân hệ <strong>Cư trú</strong>. Vui lòng liên hệ quản trị hệ
        thống.
      </div>
    )
  }

  const tabs: ResidenceTabItem[] = [
    {
      key: 'permanent',
      label: 'Thường trú',
      count: stats?.permanent_residences,
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4"
          aria-hidden="true"
        >
          <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
          <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      ),
    },
    {
      key: 'temporary',
      label: 'Tạm trú',
      count: stats?.temporary_residences,
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4"
          aria-hidden="true"
        >
          <rect width="18" height="14" x="3" y="5" rx="2" />
          <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
        </svg>
      ),
    },
    {
      key: 'temporary_absence',
      label: 'Tạm vắng',
      count: stats?.temporary_absences,
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4"
          aria-hidden="true"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" x2="9" y1="12" y2="12" />
        </svg>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Quản lý cư trú</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Quản lý đăng ký thường trú, tạm trú và khai báo tạm vắng theo đơn vị hành chính quản lý.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-500">Phạm vi quản lý:</span>
          {isAdmin ? (
            <Badge color="indigo" dot>
              Toàn hệ thống
            </Badge>
          ) : managedHamlets.length > 0 ? (
            managedHamlets.map((h) => (
              <Badge key={h.id} color="blue">
                {h.name}
              </Badge>
            ))
          ) : (
            <Badge color="amber" dot>
              Chưa gán đơn vị
            </Badge>
          )}
        </div>
      </div>

      {/* Icon + Count Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map((t) => {
          const active = tab === t.key
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'border-primary-600 text-primary-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.count !== undefined ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    active ? 'bg-primary-50 text-primary-700' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {t.count.toLocaleString('vi-VN')}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      <ResidenceTab key={tab} fixedType={tab} />
    </div>
  )
}
