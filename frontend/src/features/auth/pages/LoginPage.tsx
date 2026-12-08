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
const DEFAULT_LOGO_URL = '/api/v1/storage/image/default-company-logo.svg'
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

  const communeName = settings?.commune_name ?? 'UBND cấp xã'
  const communeAddress = settings?.commune_address ?? 'Trụ sở UBND xã'
  const communePhone = settings?.commune_phone ?? ''
  const communeEmail = settings?.commune_email ?? ''

  const companyName = settings?.company_name ?? 'Đơn vị phát triển phần mềm'
  const companyHotline = settings?.company_hotline ?? ''
  const companyWebsite = settings?.company_website ?? ''
  const companyLogo = settings?.company_logo || DEFAULT_LOGO_URL

  return (
    <div
      className="relative flex min-h-full items-center justify-center bg-slate-900 bg-cover bg-center px-4 py-8"
      style={{ backgroundImage: `url("${bgImageUrl}")` }}
    >
      {/* Light overlay keeping the uploaded background crisp */}
      <div className="absolute inset-0 bg-slate-950/20" />

      <div className="relative z-10 w-full max-w-4xl space-y-5">
        {/* Top Header outside the glass box */}
        <div className="space-y-2 text-center text-white">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/25 px-3.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
            <span className="size-2 rounded-full bg-emerald-400" />
            {siteSubtitle}
          </div>
          <h1 className="text-2xl leading-snug font-bold tracking-tight drop-shadow-xs sm:text-3xl">
            {siteTitle}
          </h1>
        </div>

        {/* Compact, lightly frosted transparent glass box */}
        <div className="rounded-2xl border border-white/20 bg-white/10 p-5 shadow-2xl backdrop-blur-md sm:p-6">
          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
            {/* Left: Top = Commune Info, Bottom = Software Company Info with Logo */}
            <div className="flex flex-col justify-between gap-5 text-white lg:col-span-7">
              {/* Top: Commune info */}
              <div className="space-y-2.5 rounded-xl border border-white/20 bg-black/20 p-5 backdrop-blur-xs">
                <p className="text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
                  Thông tin đơn vị
                </p>
                <h2 className="text-base font-bold text-white">{communeName}</h2>
                <div className="space-y-1.5 text-sm text-white/90">
                  {communeAddress ? (
                    <p>
                      <span className="text-white/70">Địa chỉ: </span>
                      {communeAddress}
                    </p>
                  ) : null}
                  {communePhone ? (
                    <p>
                      <span className="text-white/70">Điện thoại: </span>
                      {communePhone}
                    </p>
                  ) : null}
                  {communeEmail ? (
                    <p>
                      <span className="text-white/70">Email: </span>
                      {communeEmail}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Bottom: Software company info + logo */}
              <div className="flex items-center gap-4 rounded-xl border border-white/20 bg-black/20 p-4 backdrop-blur-xs">
                <img
                  src={companyLogo}
                  alt={companyName}
                  className="size-14 shrink-0 rounded-xl border border-white/25 bg-white/90 object-contain p-1.5 shadow-sm"
                />
                <div className="min-w-0 space-y-0.5 text-sm">
                  <p className="text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
                    Đơn vị phát triển phần mềm
                  </p>
                  <p className="truncate font-semibold text-white">{companyName}</p>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-white/80">
                    {companyHotline ? <span>Hỗ trợ: {companyHotline}</span> : null}
                    {companyWebsite ? <span>{companyWebsite}</span> : null}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Login Form Card */}
            <div className="lg:col-span-5">
              <div className="flex h-full flex-col justify-center rounded-xl border border-white/50 bg-white/95 p-6 shadow-md">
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
  )
}
