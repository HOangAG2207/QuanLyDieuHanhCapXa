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

const highlights = [
  'Quản lý nhân khẩu, hộ gia đình, tách/nhập hộ theo Luật Cư trú 2020',
  'Theo dõi thường trú, tạm trú, tạm vắng và cảnh báo sắp hết hạn',
  'Phân quyền chặt chẽ theo vai trò và lưu nhật ký kiểm toán đầy đủ',
]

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
  const siteDescription =
    settings?.site_description ??
    'Hỗ trợ quản lý dân cư, hộ gia đình, đăng ký cư trú theo Luật Cư trú 2020 và quản lý tổ chức bộ máy, phân quyền cán bộ cấp xã.'

  return (
    <div
      className="relative flex min-h-full items-center justify-center bg-slate-900 bg-cover bg-center px-4 py-10"
      style={{ backgroundImage: `url("${bgImageUrl}")` }}
    >
      {/* Subtle dark overlay so left info text and right login card always stay legible */}
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" />

      <div className="relative z-10 grid w-full max-w-5xl grid-cols-1 items-center gap-8 lg:grid-cols-12">
        {/* Left: System Information */}
        <div className="space-y-6 text-white lg:col-span-7 lg:pr-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-medium tracking-wide text-blue-100 backdrop-blur-sm">
            <span className="size-2 rounded-full bg-emerald-400" />
            {siteSubtitle}
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
              {siteTitle}
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
              {siteDescription}
            </p>
          </div>

          <ul className="space-y-2.5 text-sm text-slate-100">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-1 inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-primary-500/80 text-[10px] font-bold text-white">
                  ✓
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <p className="pt-2 text-xs text-slate-300/80">
            Hệ thống chỉ dành cho cán bộ, công chức được cấp tài khoản. Mọi thao tác đều được ghi
            nhận nhật ký kiểm toán.
          </p>
        </div>

        {/* Right: Login Form Card */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-white/20 bg-white/95 p-8 shadow-2xl backdrop-blur-md">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-slate-900">Đăng nhập hệ thống</h2>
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
      </div>
    </div>
  )
}
