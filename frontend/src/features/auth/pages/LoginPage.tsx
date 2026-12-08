import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { usePublicSettings } from '../../system/api'
import { useLogin } from '../api'
import { loginSchema, type LoginFormValues } from '../schemas'

type LocationState = { from?: { pathname?: string } } | null

const DEFAULT_BG_URL = '/api/v1/storage/image/default-login-bg.svg'
const APP_VERSION = 'v1.0.0'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const accessToken = useAuthStore((s) => s.accessToken)
  const loginMutation = useLogin()
  const { data: settings } = usePublicSettings()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  })

  if (accessToken) {
    return <Navigate to="/" replace />
  }

  const from = (location.state as LocationState)?.from?.pathname ?? '/'

  const onSubmit = (values: LoginFormValues) => {
    loginMutation.mutate(values, {
      onSuccess: () => {
        void navigate(from, { replace: true })
      },
    })
  }

  const serverError =
    loginMutation.error instanceof ApiError
      ? loginMutation.error.message
      : loginMutation.error
        ? 'Không thể kết nối máy chủ. Vui lòng thử lại.'
        : null

  const bgImageUrl =
    settings?.login_bg_mode === 'custom' && settings.login_bg_image
      ? settings.login_bg_image
      : DEFAULT_BG_URL

  const siteSubtitle = settings?.site_subtitle ?? 'Ủy ban nhân dân cấp xã — Cổng điều hành nội bộ'
  const siteTitle = settings?.site_title ?? 'Hệ thống quản lý điều hành cấp xã'

  return (
    <div
      className="relative flex min-h-full items-center justify-center bg-slate-900 bg-cover bg-center px-4 py-8"
      style={{ backgroundImage: `url("${bgImageUrl}")` }}
    >
      {/* Light overlay keeping the uploaded background crisp */}
      <div className="absolute inset-0 bg-slate-950/20" />

      <div className="relative z-10 w-full max-w-4xl space-y-5">
        {/* Compact, lightly frosted transparent glass box */}
        <div className="rounded-2xl border border-white/20 bg-white/10 p-5 shadow-2xl backdrop-blur-md sm:p-6">
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            {/* Left: Login Form Card */}
            <div className="lg:col-span-5">
              <div className="rounded-xl border border-white/50 bg-white/95 p-6 shadow-md">
                <div className="mb-5">
                  <h2 className="text-lg font-bold text-slate-900">Đăng nhập hệ thống</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Nhập tài khoản cán bộ, công chức để tiếp tục
                  </p>
                </div>

                {serverError ? (
                  <div
                    role="alert"
                    className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                  >
                    {serverError}
                  </div>
                ) : null}

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                  <Input
                    label="Tên đăng nhập"
                    autoComplete="username"
                    autoFocus
                    placeholder="Nhập tên đăng nhập"
                    error={errors.username?.message}
                    {...register('username')}
                  />

                  <Input
                    label="Mật khẩu"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Nhập mật khẩu"
                    error={errors.password?.message}
                    {...register('password')}
                  />

                  <Button type="submit" loading={loginMutation.isPending} className="w-full py-2.5">
                    Đăng nhập
                  </Button>
                </form>
              </div>
            </div>

            {/* Right: System Information */}
            <div className="space-y-3 text-white lg:col-span-7 lg:pl-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/20 px-3 py-1 text-xs font-medium text-white backdrop-blur-xs">
                <span className="size-2 rounded-full bg-emerald-400" />
                {siteSubtitle}
              </div>

              <h1 className="text-2xl leading-snug font-bold tracking-tight drop-shadow-xs sm:text-3xl">
                {siteTitle}
              </h1>
            </div>
          </div>
        </div>

        {/* Version footer outside the glass box */}
        <p className="border-t border-white/25 pt-3 text-center text-xs text-white/90 drop-shadow-xs">
          Phiên bản {APP_VERSION} — {siteTitle}
        </p>
      </div>
    </div>
  )
}
