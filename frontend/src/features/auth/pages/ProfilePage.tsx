import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Badge, type BadgeColor } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import { getAreaLevelMeta } from '../../residents/areaLevels'
import { useUpdateProfile } from '../api'
import { ChangePasswordModal } from '../components/ChangePasswordModal'
import { updateProfileSchema, type UpdateProfileFormValues } from '../schemas'

const ROLE_LABELS: Record<string, string> = {
  superAdmin: 'Quản trị tối cao',
  admin: 'Quản trị đơn vị',
  leader: 'Lãnh đạo UBND',
  officer: 'Công chức chuyên môn',
}

function roleBadgeColor(code: string): BadgeColor {
  if (code === 'superAdmin') return 'red'
  if (code === 'admin') return 'orange'
  if (code === 'leader') return 'indigo'
  if (code === 'officer') return 'sky'
  return 'purple'
}

function getInitials(name?: string): string {
  if (!name) return 'CB'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'CB'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function formatDateTimeVN(iso?: string): string {
  if (!iso) return 'Chưa ghi nhận'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function ProfilePage() {
  const user = useAuthStore((s) => s.user)
  const updateProfileMutation = useUpdateProfile()
  const [passwordModalOpen, setPasswordModalOpen] = useState(false)

  const isAdmin = user?.roles.includes('superAdmin') ?? false
  const managedHamlets = user?.managed_hamlets ?? []

  const profileForm = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      full_name: user?.full_name ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      position: user?.position ?? '',
    },
  })

  useEffect(() => {
    if (!user) return
    profileForm.reset({
      full_name: user.full_name,
      email: user.email ?? '',
      phone: user.phone ?? '',
      position: user.position ?? '',
    })
  }, [user, profileForm])

  const handleReset = () => {
    if (!user) return
    profileForm.reset({
      full_name: user.full_name,
      email: user.email ?? '',
      phone: user.phone ?? '',
      position: user.position ?? '',
    })
  }

  const onSaveProfile = (values: UpdateProfileFormValues) => {
    updateProfileMutation.mutate(values, {
      onSuccess: () => toast.success('Cập nhật thông tin cá nhân thành công.'),
      onError: (err) =>
        toast.error(err instanceof ApiError ? err.message : 'Cập nhật thông tin thất bại.'),
    })
  }

  const isDirty = profileForm.formState.isDirty

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Hero Banner Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="relative h-28 bg-gradient-to-r from-primary-800 via-primary-700 to-sky-600 sm:h-32">
          <div
            className="pointer-events-none absolute inset-0 opacity-15"
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 50%, #ffffff 1.5px, transparent 1.5px), radial-gradient(circle at 80% 30%, #ffffff 1.5px, transparent 1.5px)',
              backgroundSize: '36px 36px',
            }}
          />
        </div>

        <div className="relative px-6 pb-6">
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              {/* Avatar */}
              <div className="flex size-24 shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-gradient-to-br from-primary-600 to-sky-500 text-2xl font-bold tracking-wide text-white shadow-md">
                {getInitials(user?.full_name)}
              </div>

              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                    {user?.full_name ?? 'Cán bộ'}
                  </h2>
                  <Badge color={user?.is_active ? 'emerald' : 'red'} dot>
                    {user?.is_active ? 'Đang hoạt động' : 'Đã khoá'}
                  </Badge>
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-500">
                  <span className="font-mono font-semibold text-primary-700">
                    @{user?.username ?? '—'}
                  </span>
                  {user?.position ? (
                    <>
                      <span aria-hidden="true">•</span>
                      <span className="text-slate-700">{user.position}</span>
                    </>
                  ) : null}
                  {user?.department_name ? (
                    <>
                      <span aria-hidden="true">•</span>
                      <span>{user.department_name}</span>
                    </>
                  ) : null}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:pb-1">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setPasswordModalOpen(true)}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="mr-1.5 size-4"
                  aria-hidden="true"
                >
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                Đổi mật khẩu
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-column content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: Organization info & Managed Area Scope */}
        <div className="space-y-6 lg:col-span-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="mb-4 flex items-center gap-2">
              <span className="h-4 w-1 rounded-full bg-primary-600" aria-hidden="true" />
              <h3 className="text-sm font-bold tracking-wide text-slate-800 uppercase">
                Thông tin công tác
              </h3>
            </div>

            <dl className="space-y-3.5 text-sm">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <dt className="text-slate-500">Tên đăng nhập</dt>
                <dd className="font-mono font-semibold text-slate-800">
                  {user?.username ?? '—'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <dt className="text-slate-500">Phòng ban</dt>
                <dd className="text-right font-medium text-slate-800">
                  {user?.department_name ?? 'Chưa phân phòng ban'}
                </dd>
              </div>
              <div className="border-b border-slate-100 pb-3">
                <dt className="mb-2 text-slate-500">Vai trò hệ thống</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {(user?.roles ?? []).length === 0 ? (
                    <span className="text-xs text-slate-400">Chưa gán vai trò</span>
                  ) : (
                    (user?.roles ?? []).map((code) => (
                      <Badge key={code} color={roleBadgeColor(code)}>
                        {ROLE_LABELS[code] ?? code}
                      </Badge>
                    ))
                  )}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-2">
                <dt className="text-slate-500">Đăng nhập gần nhất</dt>
                <dd className="text-right text-xs font-medium text-slate-700">
                  {formatDateTimeVN(user?.last_login_at)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="mb-3 flex items-center gap-2">
              <span className="h-4 w-1 rounded-full bg-indigo-600" aria-hidden="true" />
              <h3 className="text-sm font-bold tracking-wide text-slate-800 uppercase">
                Phạm vi đơn vị quản lý
              </h3>
            </div>
            <p className="mb-3 text-xs text-slate-500">
              Dữ liệu dân cư và thống kê hiển thị theo các đơn vị địa bàn được phân công.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {isAdmin ? (
                <Badge color="indigo" dot>
                  Toàn hệ thống
                </Badge>
              ) : managedHamlets.length > 0 ? (
                managedHamlets.map((h) => (
                  <Badge key={h.id} color={getAreaLevelMeta(h.level).tone}>
                    {h.name} (Cấp {h.level})
                  </Badge>
                ))
              ) : (
                <Badge color="amber" dot>
                  Chưa gán đơn vị quản lý
                </Badge>
              )}
            </div>
          </section>
        </div>

        {/* Right column: Editable personal profile form */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs lg:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <span className="h-5 w-1 rounded-full bg-primary-600" aria-hidden="true" />
              <div>
                <h3 className="text-base font-bold text-slate-900">Cập nhật thông tin cá nhân</h3>
                <p className="text-xs text-slate-500">
                  Chỉnh sửa họ tên, chức vụ và thông tin liên hệ của bạn.
                </p>
              </div>
            </div>
            {isDirty ? (
              <Badge color="amber" dot>
                Chưa lưu thay đổi
              </Badge>
            ) : null}
          </div>

          <form
            onSubmit={profileForm.handleSubmit(onSaveProfile)}
            className="space-y-5 p-6"
            noValidate
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Họ và tên *"
                placeholder="Nhập họ và tên đầy đủ"
                leftIcon={
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-4"
                  >
                    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                }
                error={profileForm.formState.errors.full_name?.message}
                {...profileForm.register('full_name')}
              />
              <Input
                label="Chức vụ"
                placeholder="VD: Công chức Văn hoá - Xã hội"
                leftIcon={
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-4"
                  >
                    <rect width="20" height="14" x="2" y="7" rx="2" ry="2" />
                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                  </svg>
                }
                error={profileForm.formState.errors.position?.message}
                {...profileForm.register('position')}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Email công vụ"
                type="email"
                placeholder="canbo@xa.gov.vn"
                leftIcon={
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-4"
                  >
                    <rect width="20" height="16" x="2" y="4" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                }
                error={profileForm.formState.errors.email?.message}
                {...profileForm.register('email')}
              />
              <Input
                label="Số điện thoại"
                placeholder="Nhập số điện thoại liên hệ"
                leftIcon={
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-4"
                  >
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                }
                error={profileForm.formState.errors.phone?.message}
                {...profileForm.register('phone')}
              />
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
              Các thông tin về <strong>Tên đăng nhập, Phòng ban, Vai trò</strong> và{' '}
              <strong>Đơn vị địa bàn quản lý</strong> do quản trị hệ thống phân công. Nếu cần điều
              chỉnh, vui lòng liên hệ quản trị viên.
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="secondary"
                disabled={!isDirty || updateProfileMutation.isPending}
                onClick={handleReset}
              >
                Khôi phục
              </Button>
              <Button type="submit" loading={updateProfileMutation.isPending}>
                Lưu thay đổi
              </Button>
            </div>
          </form>
        </section>
      </div>

      <ChangePasswordModal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
      />
    </div>
  )
}
