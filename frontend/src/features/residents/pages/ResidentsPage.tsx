import { Badge } from '../../../components/ui/Badge'
import { useAuthStore } from '../../../stores/authStore'
import { ResidentTab } from '../components/ResidentTab'

export function ResidentsPage() {
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.roles.includes('superAdmin') ?? false
  const managedHamlets = user?.managed_hamlets ?? []
  const canRead = useAuthStore((s) => s.hasPermission('residents:read'))

  if (!canRead) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        Bạn chưa được cấp quyền xem phân hệ <strong>Nhân khẩu</strong>. Vui lòng liên hệ quản trị hệ
        thống.
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Quản lý nhân khẩu</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Hồ sơ gốc định danh từng công dân, liên kết quan hệ gia đình (cha/mẹ), hộ gia đình, cư
            trú và khai sinh/khai tử.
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

      <ResidentTab />
    </div>
  )
}
