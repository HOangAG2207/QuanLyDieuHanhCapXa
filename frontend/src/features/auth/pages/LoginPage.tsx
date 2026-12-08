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
      className="relative flex min-h-full items-center justify-center bg-slate-900 bg-cover bg-center px-4 py-10"
      style={{ backgroundImage: `url("${bgImageUrl}")` }}
    >
      {/* Subtle dark overlay for contrast */}
      <div className="absolute inset-0 bg-slate-950/45" />

      {/* Frosted glass container wrapping both form & system info */}
      <div className="relative z-10 w-full max-w-4xl rounded-3xl border border-white/25 bg-white/15 p-6 shadow-2xl backdrop-blur-xl sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Left: Login Form Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-white/40 bg-white/90 p-7 shadow-lg backdrop-blur-md">
              <div className="mb-5">
                <h2 className="text-lg font-bold text-slate-900">Đăng nhập hệ thống</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Nhập tài khoản cán bộ, công chức để tiếp tục
                </p>
              </div>

              {serverError ? (
                <div
                  role="alert"
                  className="mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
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
          <div className="space-y-3 text-white lg:col-span-6 lg:pl-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-medium text-blue-50 backdrop-blur-sm">
              <span className="size-2 rounded-full bg-emerald-400" />
              {siteSubtitle}
            </div>

            <h1 className="text-xl leading-snug font-bold tracking-tight sm:text-2xl">
              {siteTitle}
            </h1>
          </div>
        </div>

        {/* Footer note spanning under both form and info inside glass container */}
        <p className="mt-6 border-t border-white/20 pt-4 text-center text-xs text-white/85">
          Hệ thống chỉ dành cho cán bộ, công chức được cấp tài khoản. Mọi thao tác đều được ghi nhận
          nhật ký kiểm toán.
        </p>
      </div>
    </div>
  )
}
