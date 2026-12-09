import { Badge } from '../../../components/ui/Badge'
import { useAuthStore } from '../../../stores/authStore'
import { useDashboardStats, useHealth } from '../api'

/** Civil status counts cover the current calendar year (computed on the server). */
const CURRENT_YEAR = new Date().getFullYear()

function StatusBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${
        ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
      }`}
    >
      <span className={`size-2 rounded-full ${ok ? 'bg-emerald-500' : 'bg-red-500'}`} />
      {label}
    </span>
  )
}

function StatCard({
  label,
  value,
  sublabel,
  highlight = false,
}: {
  label: string
  value: number | undefined
  sublabel?: string
  highlight?: boolean
}) {
  return (
    <div
      className={`rounded-lg border p-5 ${
        highlight ? 'border-amber-300 bg-amber-50/50' : 'border-slate-200 bg-white'
      }`}
    >
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-bold text-slate-900">
        {value === undefined ? '—' : value.toLocaleString('vi-VN')}
      </p>
      {sublabel ? <p className="mt-1 text-xs text-slate-500">{sublabel}</p> : null}
    </div>
  )
}

export function HomePage() {
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.roles.includes('superAdmin') ?? false
  const managedHamlets = user?.managed_hamlets ?? []
  const { data: health, isPending: healthPending, isError: healthError } = useHealth()
  const { data: stats } = useDashboardStats()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Tổng quan địa bàn</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Thống kê nhanh dân cư – hộ gia đình – cư trú – hộ tịch theo phạm vi đơn vị quản lý và trạng thái
            hệ thống.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-500">Phạm vi thống kê:</span>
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

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Nhân khẩu đang cư trú" value={stats?.total_residents} />
        <StatCard label="Hộ gia đình hoạt động" value={stats?.total_households} />
        <StatCard label="Đơn vị hành chính" value={stats?.total_hamlets} />
        <StatCard label="Cán bộ, công chức" value={stats?.total_users} />
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Đăng ký thường trú" value={stats?.permanent_residences} />
        <StatCard label="Đăng ký tạm trú" value={stats?.temporary_residences} />
        <StatCard label="Khai báo tạm vắng" value={stats?.temporary_absences} />
        <StatCard
          label="Tạm trú sắp hết hạn"
          value={stats?.expiring_temporary_residences}
          sublabel="Trong vòng 15 ngày tới"
          highlight={(stats?.expiring_temporary_residences ?? 0) > 0}
        />
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-700 uppercase">Hộ tịch năm {CURRENT_YEAR}</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label="Đăng ký khai sinh" value={stats?.birth_records} />
          <StatCard label="Đăng ký khai tử" value={stats?.death_records} />
          <StatCard label="Đăng ký kết hôn" value={stats?.marriage_records} />
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h3 className="mb-3 text-sm font-semibold text-slate-700 uppercase">Trạng thái hệ thống</h3>
        {healthPending ? (
          <p className="text-sm text-slate-500">Đang kiểm tra...</p>
        ) : (
          <div className="flex flex-wrap gap-3">
            <StatusBadge
              ok={!healthError}
              label={healthError ? 'API: không kết nối được' : 'API: hoạt động'}
            />
            <StatusBadge
              ok={health?.database === 'up'}
              label={health?.database === 'up' ? 'Cơ sở dữ liệu: hoạt động' : 'Cơ sở dữ liệu: lỗi'}
            />
          </div>
        )}
      </section>
    </div>
  )
}
