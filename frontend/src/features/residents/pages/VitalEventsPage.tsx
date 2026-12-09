import { useState, type ReactNode } from 'react'
import { Badge } from '../../../components/ui/Badge'
import { useAuthStore } from '../../../stores/authStore'
import { useDashboardStats } from '../../system/api'
import { VitalEventTab, type VitalEventType } from '../components/VitalEventTab'

type TabItem = {
  key: VitalEventType
  label: string
  count?: number
  icon: ReactNode
}

export function VitalEventsPage() {
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.roles.includes('superAdmin') ?? false
  const managedHamlets = user?.managed_hamlets ?? []
  const canRead = useAuthStore((s) => s.hasPermission('population_changes:read'))
  const { data: stats } = useDashboardStats()
  const [tab, setTab] = useState<VitalEventType>('birth')

  if (!canRead) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        Bạn chưa được cấp quyền xem phân hệ <strong>Khai sinh/tử</strong>. Vui lòng liên hệ quản trị
        hệ thống.
      </div>
    )
  }

  const tabs: TabItem[] = [
    {
      key: 'birth',
      label: 'Khai sinh',
      count: stats?.birth_records,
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
          <path d="M9 12h.01" />
          <path d="M15 12h.01" />
          <path d="M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5" />
          <path d="M19 6.3a9 9 0 0 1 1.8 3.9 2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1" />
        </svg>
      ),
    },
    {
      key: 'death',
      label: 'Khai tử',
      count: stats?.death_records,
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
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
          <path d="M12 18v-6" />
          <path d="M9 15h6" />
        </svg>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Quản lý khai sinh/tử</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Quản lý hồ sơ đăng ký khai sinh và khai tử trên địa bàn quản lý.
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

      <VitalEventTab key={tab} eventType={tab} />
    </div>
  )
}
