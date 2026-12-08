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
const DEFAULT_LOGO_URL = '/api/v1/storage/company/aggdxcenter-logo.png'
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

  const communeAddress = settings?.commune_address ?? ''
  const communePhone = settings?.commune_phone ?? ''
  const communeEmail = settings?.commune_email ?? ''

  const companyName = settings?.company_name ?? 'Trung tâm Chuyển đổi số An Giang'
  const companyHotline = settings?.company_hotline ?? ''
  const companyWebsite = settings?.company_website ?? ''
  const companyLogo = settings?.company_logo || DEFAULT_LOGO_URL

  return (
    <div
      className="relative flex min-h-full flex-col bg-slate-900 bg-cover bg-center p-4 sm:p-6"
      style={{ backgroundImage: `url("${bgImageUrl}")` }}
    >
      {/* Light overlay keeping the uploaded background crisp */}
      <div className="absolute inset-0 bg-slate-950/20" />

      {/* Top-Left outside glass box: Software Company Info + Horizontal Logo */}
      <header className="relative z-10 flex justify-start">
        <div className="inline-flex max-w-full flex-col gap-1.5 rounded-xl border border-white/50 bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur-md">
          <img
            src={companyLogo}
            alt={companyName}
            className="h-9 w-auto max-w-full object-contain object-left sm:h-10"
          />
          {companyHotline || companyWebsite ? (
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 border-t border-slate-200/80 pt-1.5 text-[11px] text-slate-600">
              {companyHotline ? (
                <span>
                  Hỗ trợ: <strong className="text-slate-800">{companyHotline}</strong>
                </span>
              ) : null}
              {companyWebsite ? <span>{companyWebsite}</span> : null}
            </div>
          ) : null}
        </div>
      </header>

      {/* Center: Frosted glass box + Version footer */}
      <div className="relative z-10 flex flex-1 items-center justify-center py-6">
        <div className="w-full max-w-4xl space-y-5">
          {/* Compact, lightly frosted transparent glass box */}
          <div className="rounded-2xl border border-white/20 bg-white/10 p-5 shadow-2xl backdrop-blur-md sm:p-6">
            <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
              {/* Left: Header + Commune Info (no box wrapper) */}
              <div className="space-y-3 py-1 text-white lg:col-span-7 lg:pr-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/20 px-3 py-1 text-xs font-medium text-white backdrop-blur-xs">
                  <span className="size-2 rounded-full bg-emerald-400" />
                  {siteSubtitle}
                </div>

                <h1 className="text-2xl leading-snug font-bold tracking-tight drop-shadow-xs sm:text-3xl">
                  {siteTitle}
                </h1>

                <div className="space-y-1 pt-1 text-sm text-white/90 drop-shadow-xs">
                  {communeAddress ? (
                    <p>
                      <span className="text-white/75">Địa chỉ: </span>
                      {communeAddress}
                    </p>
                  ) : null}
                  {communePhone ? (
                    <p>
                      <span className="text-white/75">Điện thoại: </span>
                      {communePhone}
                    </p>
                  ) : null}
                  {communeEmail ? (
                    <p>
                      <span className="text-white/75">Email: </span>
                      {communeEmail}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Right: Login Form Card */}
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
            </div>
          </div>

          {/* Version footer outside the glass box */}
          <p className="border-t border-white/25 pt-3 text-center text-xs text-white/90 drop-shadow-xs">
            Phiên bản {APP_VERSION} — {siteTitle}
          </p>
        </div>
      </div>
    </div>
  )
}
