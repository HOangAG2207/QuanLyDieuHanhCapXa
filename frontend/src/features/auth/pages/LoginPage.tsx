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
      className="relative flex min-h-full flex-col justify-between bg-slate-900 bg-cover bg-center bg-no-repeat p-4 sm:p-6 lg:p-8"
      style={{ backgroundImage: `url("${bgImageUrl}")` }}
    >
      {/* Balanced vignette overlay: keeps uploaded wallpaper crisp while ensuring text legibility */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-slate-950/40 via-slate-950/20 to-slate-950/45" />

      {/* Top Bar: Software developer logo & support info anchored at top-left outside the glass box */}
      <header className="relative z-10 flex items-start justify-start">
        <div className="inline-flex max-w-full flex-col gap-1.5 rounded-xl border border-white/60 bg-white/95 px-3.5 py-2.5 shadow-lg backdrop-blur-md sm:px-4">
          <img
            src={companyLogo}
            alt={companyName}
            className="h-8 w-auto max-w-full object-contain object-left sm:h-9"
          />
          {companyHotline || companyWebsite ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-t border-slate-200/80 pt-1.5 text-[11px] text-slate-600">
              {companyHotline ? (
                <span className="inline-flex items-center gap-1">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-3 text-primary-600"
                    aria-hidden="true"
                  >
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  Hỗ trợ: <strong className="font-semibold text-slate-800">{companyHotline}</strong>
                </span>
              ) : null}
              {companyWebsite ? (
                <span className="inline-flex items-center gap-1">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-3 text-primary-600"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                    <path d="M2 12h20" />
                  </svg>
                  {companyWebsite}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      {/* Main Center Stage: Compact Frosted Glass Container */}
      <main className="relative z-10 flex flex-1 items-center justify-center py-6 sm:py-8">
        <div className="w-full max-w-4xl">
          <div className="rounded-2xl border border-white/25 bg-gradient-to-br from-white/15 via-white/10 to-slate-950/20 p-5 shadow-2xl ring-1 ring-white/10 backdrop-blur-md sm:p-7 lg:p-8">
            <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-8">
              {/* Left Column: Agency identity & commune contact details */}
              <section className="space-y-4 text-white lg:col-span-7 lg:pr-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-slate-950/25 px-3.5 py-1 text-xs font-medium tracking-wide text-white/95 backdrop-blur-xs">
                  <span className="size-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]" />
                  <span>{siteSubtitle}</span>
                </div>

                <div className="space-y-3">
                  <h1 className="text-2xl leading-snug font-bold tracking-tight text-white drop-shadow-sm sm:text-3xl">
                    {siteTitle}
                  </h1>
                  <div className="h-1 w-14 rounded-full bg-gradient-to-r from-amber-300 via-amber-200 to-sky-300" />
                </div>

                {communeAddress || communePhone || communeEmail ? (
                  <ul className="space-y-2.5 pt-1 text-sm text-white/95">
                    {communeAddress ? (
                      <li className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-white/15 text-white/90"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="size-3.5"
                          >
                            <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                        </span>
                        <span className="leading-relaxed drop-shadow-xs">{communeAddress}</span>
                      </li>
                    ) : null}
                    {communePhone ? (
                      <li className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="flex size-6 shrink-0 items-center justify-center rounded-md bg-white/15 text-white/90"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="size-3.5"
                          >
                            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                          </svg>
                        </span>
                        <span className="drop-shadow-xs">{communePhone}</span>
                      </li>
                    ) : null}
                    {communeEmail ? (
                      <li className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="flex size-6 shrink-0 items-center justify-center rounded-md bg-white/15 text-white/90"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="size-3.5"
                          >
                            <rect width="20" height="16" x="2" y="4" rx="2" />
                            <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                          </svg>
                        </span>
                        <span className="drop-shadow-xs">{communeEmail}</span>
                      </li>
                    ) : null}
                  </ul>
                ) : null}
              </section>

              {/* Right Column: Elevated White Login Form Card */}
              <section className="lg:col-span-5">
                <div className="rounded-xl border border-white/70 bg-white/95 p-6 shadow-xl backdrop-blur-sm sm:p-7">
                  <div className="mb-5 flex items-center gap-3">
                    <div
                      aria-hidden="true"
                      className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600 ring-1 ring-primary-100"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="size-5"
                      >
                        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </div>
                    <div>
                      <h2 className="text-lg leading-tight font-bold text-slate-900">
                        Đăng nhập hệ thống
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Dành cho cán bộ, công chức cơ quan
                      </p>
                    </div>
                  </div>

                  {serverError ? (
                    <div
                      role="alert"
                      className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" x2="12" y1="8" y2="12" />
                        <line x1="12" x2="12.01" y1="16" y2="16" />
                      </svg>
                      <span>{serverError}</span>
                    </div>
                  ) : null}

                  <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                    <Input
                      label="Tên đăng nhập"
                      autoComplete="username"
                      autoFocus
                      placeholder="Nhập tên đăng nhập"
                      error={errors.username?.message}
                      leftIcon={
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="size-4"
                        >
                          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                          <circle cx="12" cy="7" r="4" />
                        </svg>
                      }
                      {...register('username')}
                    />

                    <Input
                      label="Mật khẩu"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Nhập mật khẩu"
                      error={errors.password?.message}
                      leftIcon={
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="size-4"
                        >
                          <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                      }
                      {...register('password')}
                    />

                    <Button
                      type="submit"
                      loading={loginMutation.isPending}
                      className="mt-1 w-full rounded-lg py-2.5 font-semibold shadow-sm"
                    >
                      Đăng nhập
                    </Button>
                  </form>
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Footer outside the glass box: Version info */}
      <footer className="relative z-10 mx-auto w-full max-w-4xl border-t border-white/20 pt-3 text-center text-xs text-white/90 drop-shadow-xs">
        Phiên bản {APP_VERSION} — {siteTitle}
      </footer>
    </div>
  )
}
