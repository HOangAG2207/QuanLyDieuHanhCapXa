import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { useChangePassword, useUpdateProfile } from '../api'
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordFormValues,
  type UpdateProfileFormValues,
} from '../schemas'

export function ProfilePage() {
  const user = useAuthStore((s) => s.user)
  const updateProfileMutation = useUpdateProfile()
  const changePasswordMutation = useChangePassword()

  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const profileForm = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      full_name: user?.full_name ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      position: user?.position ?? '',
    },
  })

  const pwdForm = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      current_password: '',
      new_password: '',
      confirm_password: '',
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

  const onChangePassword = (values: ChangePasswordFormValues) => {
    setPwdMsg(null)
    changePasswordMutation.mutate(values, {
      onSuccess: () => {
        setPwdMsg({
          type: 'ok',
          text: 'Đổi mật khẩu thành công. Các phiên đăng nhập khác đã được thu hồi.',
        })
        pwdForm.reset({ current_password: '', new_password: '', confirm_password: '' })
      },
      onError: (err) =>
        setPwdMsg({
          type: 'err',
          text: err instanceof ApiError ? err.message : 'Đổi mật khẩu thất bại.',
        }),
    })
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Tài khoản cá nhân</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Xem, cập nhật thông tin liên hệ và thay đổi mật khẩu đăng nhập của bạn.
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

      {/* Change password */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h3 className="mb-1 text-base font-semibold text-slate-900">Đổi mật khẩu</h3>
        <p className="mb-4 text-xs text-slate-500">
          Mật khẩu mới cần tối thiểu 8 ký tự và khác mật khẩu hiện tại.
        </p>

        {pwdMsg ? (
          <div
            role="alert"
            className={`mb-4 rounded-md border px-3.5 py-2.5 text-sm ${
              pwdMsg.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {pwdMsg.text}
          </div>
        ) : null}

        <form onSubmit={pwdForm.handleSubmit(onChangePassword)} className="space-y-4" noValidate>
          <Input
            label="Mật khẩu hiện tại *"
            type="password"
            autoComplete="current-password"
            error={pwdForm.formState.errors.current_password?.message}
            {...pwdForm.register('current_password')}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Mật khẩu mới *"
              type="password"
              autoComplete="new-password"
              error={pwdForm.formState.errors.new_password?.message}
              {...pwdForm.register('new_password')}
            />
            <Input
              label="Xác nhận mật khẩu mới *"
              type="password"
              autoComplete="new-password"
              error={pwdForm.formState.errors.confirm_password?.message}
              {...pwdForm.register('confirm_password')}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={changePasswordMutation.isPending}>
              Đổi mật khẩu
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}
