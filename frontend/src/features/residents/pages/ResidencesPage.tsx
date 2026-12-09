import { Badge } from '../../../components/ui/Badge'
import { useAuthStore } from '../../../stores/authStore'
import { useDashboardStats } from '../../system/api'
import { ResidenceTab } from '../components/ResidenceTab'

export function ResidencesPage() {
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.roles.includes('admin') ?? false
  const managedHamlets = user?.managed_hamlets ?? []
  const canRead = useAuthStore((s) => s.hasPermission('residences:read'))
  const { data: stats } = useDashboardStats()

  if (!canRead) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        Bạn chưa được cấp quyền xem phân hệ <strong>Cư trú</strong>. Vui lòng liên hệ quản trị hệ
        thống.
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Quản lý cư trú</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Quản lý đăng ký thường trú, tạm trú, khai báo tạm vắng và theo dõi hồ sơ sắp hết hạn.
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

      {stats ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <div>
              <p className="text-xs font-medium text-slate-500">Đăng ký thường trú</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">
                {stats.permanent_residences.toLocaleString('vi-VN')}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Đang còn hiệu lực</p>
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
                <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
                <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              </svg>
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <div>
              <p className="text-xs font-medium text-slate-500">Đăng ký tạm trú</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">
                {stats.temporary_residences.toLocaleString('vi-VN')}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Đang còn hiệu lực</p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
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
                <rect width="18" height="14" x="3" y="5" rx="2" />
                <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
              </svg>
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <div>
              <p className="text-xs font-medium text-slate-500">Khai báo tạm vắng</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">
                {stats.temporary_absences.toLocaleString('vi-VN')}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Đang theo dõi</p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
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
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" x2="9" y1="12" y2="12" />
              </svg>
            </span>
          </div>

          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-3 shadow-2xs ${
              stats.expiring_temporary_residences > 0
                ? 'border-amber-300 bg-amber-50/50'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div>
              <p className="text-xs font-medium text-slate-500">Tạm trú sắp hết hạn</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900">
                {stats.expiring_temporary_residences.toLocaleString('vi-VN')}
              </p>
              <p className="mt-0.5 text-xs text-amber-700">Trong vòng 30 ngày tới</p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-amber-100/80 text-amber-700">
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
        </div>
      ) : null}

      <ResidenceTab />
    </div>
  )
}
