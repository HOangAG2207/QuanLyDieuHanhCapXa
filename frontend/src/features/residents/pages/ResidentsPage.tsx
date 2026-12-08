import { useState, type ReactNode } from 'react'
import { Badge } from '../../../components/ui/Badge'
import { useAuthStore } from '../../../stores/authStore'
import { useDashboardStats } from '../../system/api'
import { HamletTab } from '../components/HamletTab'
import { HouseholdTab } from '../components/HouseholdTab'
import { PopulationChangeTab } from '../components/PopulationChangeTab'
import { ResidenceTab } from '../components/ResidenceTab'
import { ResidentTab } from '../components/ResidentTab'

type TabKey = 'residents' | 'households' | 'residences' | 'changes' | 'hamlets'

export function ResidentsPage() {
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.roles.includes('admin') ?? false
  const managedHamlets = user?.managed_hamlets ?? []
  const canReadResidents = useAuthStore((s) => s.hasPermission('residents:read'))
  const canReadHouseholds = useAuthStore((s) => s.hasPermission('households:read'))
  const canReadResidences = useAuthStore((s) => s.hasPermission('residences:read'))
  const canReadCatalogs = useAuthStore((s) => s.hasPermission('catalogs:read'))

  const { data: stats } = useDashboardStats()

  const tabs: {
    key: TabKey
    label: string
    visible: boolean
    count?: number
    icon: ReactNode
  }[] = [
    {
      key: 'residents',
      label: 'Nhân khẩu',
      visible: canReadResidents,
      count: stats?.total_residents,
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
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      key: 'households',
      label: 'Hộ gia đình',
      visible: canReadHouseholds,
      count: stats?.total_households,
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
      key: 'residences',
      label: 'Cư trú',
      visible: canReadResidences,
      count: stats
        ? stats.permanent_residences + stats.temporary_residences + stats.temporary_absences
        : undefined,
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
      key: 'changes',
      label: 'Biến động',
      visible: canReadResidents,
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
          <path d="M3 3v16a2 2 0 0 0 2 2h16" />
          <path d="m19 9-5 5-4-4-3 3" />
        </svg>
      ),
    },
    {
      key: 'hamlets',
      label: 'Đơn vị địa bàn',
      visible: canReadCatalogs,
      count: stats?.total_hamlets,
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
          <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      ),
    },
  ]

  const visibleTabs = tabs.filter((t) => t.visible)
  const [tab, setTab] = useState<TabKey>(visibleTabs[0]?.key ?? 'residents')

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Dân cư – Hộ gia đình – Cư trú</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Quản lý nhân khẩu, hộ gia đình, đăng ký thường trú/tạm trú/tạm vắng, biến động và đơn vị
            địa bàn 3 cấp.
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

      {/* Compact KPI Summary Strip */}
      {stats ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <div>
              <p className="text-xs font-medium text-slate-500">Tổng nhân khẩu</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">
                {stats.total_residents.toLocaleString('vi-VN')}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Thường trú: <strong className="text-slate-700">{stats.permanent_residences}</strong>
              </p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-5"
                aria-hidden="true"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <div>
              <p className="text-xs font-medium text-slate-500">Hộ gia đình</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">
                {stats.total_households.toLocaleString('vi-VN')}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Đang hoạt động trên địa bàn</p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-5"
                aria-hidden="true"
              >
                <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
                <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              </svg>
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <div>
              <p className="text-xs font-medium text-slate-500">Tạm trú / Tạm vắng</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">
                {stats.temporary_residences.toLocaleString('vi-VN')}{' '}
                <span className="text-base font-normal text-slate-400">/</span>{' '}
                {stats.temporary_absences.toLocaleString('vi-VN')}
              </p>
              <p className="mt-0.5 text-xs">
                {stats.expiring_temporary_residences > 0 ? (
                  <span className="font-medium text-amber-700">
                    {stats.expiring_temporary_residences} tạm trú sắp hết hạn (30 ngày)
                  </span>
                ) : (
                  <span className="text-slate-500">Không có hồ sơ sắp hết hạn</span>
                )}
              </p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-5"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <div>
              <p className="text-xs font-medium text-slate-500">Đơn vị địa bàn</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">
                {stats.total_hamlets.toLocaleString('vi-VN')}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Trong phạm vi quản lý</p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-5"
                aria-hidden="true"
              >
                <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </span>
          </div>
        </div>
      ) : null}

      {/* Icon + Count Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {visibleTabs.map((t) => {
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

      {tab === 'residents' && canReadResidents ? <ResidentTab /> : null}
      {tab === 'households' && canReadHouseholds ? <HouseholdTab /> : null}
      {tab === 'residences' && canReadResidences ? <ResidenceTab /> : null}
      {tab === 'changes' && canReadResidents ? <PopulationChangeTab /> : null}
      {tab === 'hamlets' && canReadCatalogs ? <HamletTab /> : null}
    </div>
  )
}
