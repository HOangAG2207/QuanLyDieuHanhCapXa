import { Badge } from '../../../components/ui/Badge'
import { useAuthStore } from '../../../stores/authStore'
import { HouseholdTab } from '../components/HouseholdTab'

export function HouseholdsPage() {
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.roles.includes('superAdmin') ?? false
  const managedHamlets = user?.managed_hamlets ?? []
  const canRead = useAuthStore((s) => s.hasPermission('households:read'))

  if (!canRead) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        Bạn chưa được cấp quyền xem phân hệ <strong>Hộ gia đình</strong>. Vui lòng liên hệ quản trị
        hệ thống.
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Quản lý hộ gia đình</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Quản lý nhóm người cùng đăng ký cư trú tại một chỗ ở, chủ hộ, quan hệ với chủ hộ và lịch
            sử tách/nhập hộ.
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

      <HouseholdTab />
    </div>
  )
}
