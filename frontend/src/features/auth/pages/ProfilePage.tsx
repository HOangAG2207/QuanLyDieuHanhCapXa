import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { useUpdateProfile } from '../api'
import { updateProfileSchema, type UpdateProfileFormValues } from '../schemas'

export function ProfilePage() {
  const user = useAuthStore((s) => s.user)
  const updateProfileMutation = useUpdateProfile()

  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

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

  const onSaveProfile = (values: UpdateProfileFormValues) => {
    setProfileMsg(null)
    updateProfileMutation.mutate(values, {
      onSuccess: () => setProfileMsg({ type: 'ok', text: 'Cập nhật thông tin cá nhân thành công.' }),
      onError: (err) =>
        setProfileMsg({
          type: 'err',
          text: err instanceof ApiError ? err.message : 'Cập nhật thông tin thất bại.',
        }),
    })
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Thông tin cá nhân</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Xem và cập nhật thông tin liên hệ của tài khoản đang đăng nhập.
        </p>
      </div>

      {/* Account info summary */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h3 className="mb-4 text-base font-semibold text-slate-900">Thông tin tài khoản</h3>
        <div className="mb-5 grid grid-cols-1 gap-3 rounded-md bg-slate-50 p-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">Tên đăng nhập</p>
            <p className="font-mono font-semibold text-slate-800">{user?.username ?? '—'}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Phòng ban</p>
            <p className="font-medium text-slate-800">{user?.department_name ?? 'Chưa gán'}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Vai trò</p>
            <p className="font-medium text-slate-800">{user?.roles.join(', ') || '—'}</p>
          </div>
        </div>

        {profileMsg ? (
          <div
            role="alert"
            className={`mb-4 rounded-md border px-3.5 py-2.5 text-sm ${
              profileMsg.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {profileMsg.text}
          </div>
        ) : null}

        <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Họ và tên *"
              error={profileForm.formState.errors.full_name?.message}
              {...profileForm.register('full_name')}
            />
            <Input
              label="Chức vụ"
              error={profileForm.formState.errors.position?.message}
              {...profileForm.register('position')}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Email"
              type="email"
              error={profileForm.formState.errors.email?.message}
              {...profileForm.register('email')}
            />
            <Input
              label="Số điện thoại"
              error={profileForm.formState.errors.phone?.message}
              {...profileForm.register('phone')}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={updateProfileMutation.isPending}>
              Lưu thông tin cá nhân
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}
