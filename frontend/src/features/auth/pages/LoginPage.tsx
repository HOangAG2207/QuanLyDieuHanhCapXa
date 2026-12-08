import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { usePublicSettings } from '../../system/api'
import { useCaptcha, useLogin } from '../api'
import { loginSchema, type LoginFormValues } from '../schemas'

type LocationState = { from?: { pathname?: string } } | null

const DEFAULT_BG_URL = '/default-login-bg.svg'
const DEFAULT_LOGO_URL = '/aggdxcenter-logo.png'
const APP_VERSION = 'v1.0.0'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const accessToken = useAuthStore((s) => s.accessToken)
  const loginMutation = useLogin()
  const { data: settings } = usePublicSettings()
  const {
    data: captcha,
    isFetching: captchaFetching,
    refetch: refetchCaptcha,
  } = useCaptcha(!accessToken)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '', captcha_code: '' },
  })

  if (accessToken) {
    return <Navigate to="/" replace />
  }

  const from = (location.state as LocationState)?.from?.pathname ?? '/'

  const handleRefreshCaptcha = () => {
    setValue('captcha_code', '')
    void refetchCaptcha()
  }

  const onSubmit = (values: LoginFormValues) => {
    if (!captcha?.captcha_id) {
      void refetchCaptcha()
      return
    }
    loginMutation.mutate(
      { ...values, captcha_id: captcha.captcha_id },
      {
        onSuccess: () => {
          void navigate(from, { replace: true })
        },
        onError: () => {
          setValue('captcha_code', '')
          void refetchCaptcha()
        },
      },
    )
  }

  const serverError =
    loginMutation.error instanceof ApiError
      ? loginMutation.error.message
      : loginMutation.error
        ? 'Không thể kết nối máy chủ. Vui lòng thử lại.'
        : null

  const siteSubtitle = settings?.site_subtitle ?? 'Ủy ban nhân dân cấp xã — Cổng điều hành nội bộ'
  const siteTitle = settings?.site_title ?? 'Hệ thống quản lý điều hành cấp xã'

  const communeAddress = settings?.commune_address ?? ''
  const communePhone = settings?.commune_phone ?? ''
  const communeEmail = settings?.commune_email ?? ''

  const companyName = settings?.company_name ?? 'Trung tâm Chuyển đổi số An Giang'
  const companyHotline = settings?.company_hotline ?? ''
  const companyWebsite = settings?.company_website ?? ''

  const hasCommuneInfo = Boolean(communeAddress || communePhone || communeEmail)
  const hasCompanySupport = Boolean(companyHotline || companyWebsite)

  return (
    <div
      className="relative flex min-h-full flex-col justify-between bg-slate-900 bg-cover bg-center bg-no-repeat p-4 sm:p-6 lg:px-10 lg:py-7"
      style={{ backgroundImage: `url("${DEFAULT_BG_URL}")` }}
    >
      {/* Subtle tint over the default blue banner */}
      <div className="pointer-events-none absolute inset-0 bg-slate-950/15" />

      {/* Top Bar (outside glass box): Company Logo top-left, Technical Support pill top-right */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-xl border border-white/60 bg-white/95 px-3.5 py-2 shadow-lg backdrop-blur-md">
          <img
            src={DEFAULT_LOGO_URL}
            alt={companyName}
            className="h-8 w-auto max-w-[260px] object-contain object-left sm:h-9 sm:max-w-[320px]"
          />
        </div>

        {hasCompanySupport ? (
          <div className="inline-flex flex-wrap items-center gap-x-4 gap-y-1 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs text-white shadow-sm backdrop-blur-md">
            {companyHotline ? (
              <span className="inline-flex items-center gap-1.5">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-3.5 text-amber-300"
                  aria-hidden="true"
                >
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                <span className="text-blue-100/85">Hỗ trợ:</span>
                <strong className="font-semibold text-white">{companyHotline}</strong>
              </span>
            ) : null}
            {companyHotline && companyWebsite ? (
              <span aria-hidden="true" className="hidden h-3.5 w-px bg-white/25 sm:inline-block" />
            ) : null}
            {companyWebsite ? (
              <span className="inline-flex items-center gap-1.5">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-3.5 text-sky-300"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                  <path d="M2 12h20" />
                </svg>
                <span>{companyWebsite}</span>
              </span>
            ) : null}
          </div>
        ) : null}
      </header>

      {/* Main Center Stage: Light Transparent Frosted Glass Container */}
      <main className="relative z-10 flex flex-1 items-center justify-center py-6 sm:py-8">
        <div className="w-full max-w-4xl">
          <div className="rounded-2xl border border-white/20 bg-white/10 p-5 shadow-2xl backdrop-blur-md sm:p-7 lg:p-8">
            <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-8">
              {/* Left Column: Structured Agency Identity & Commune Contact Grid */}
              <section className="flex flex-col justify-center space-y-5 text-white lg:col-span-7 lg:pr-3">
                {/* Agency Eyebrow + Title */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-amber-300 uppercase">
                    <span className="size-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]" />
                    <span className="leading-snug">{siteSubtitle}</span>
                  </div>

                  <h1 className="text-2xl leading-tight font-bold tracking-tight text-white drop-shadow-sm sm:text-[28px] lg:text-[30px]">
                    {siteTitle}
                  </h1>
                </div>

                {/* Commune Contact Information: Clean 2-row metadata layout */}
                {hasCommuneInfo ? (
                  <div className="space-y-3 border-t border-white/20 pt-4">
                    <p className="text-[11px] font-semibold tracking-widest text-slate-300 uppercase">
                      Thông tin đơn vị
                    </p>

                    <div className="space-y-3 text-sm">
                      {communeAddress ? (
                        <div className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-amber-300 ring-1 ring-white/15"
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
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium text-slate-300">Địa chỉ</p>
                            <p className="leading-snug font-medium text-white">{communeAddress}</p>
                          </div>
                        </div>
                      ) : null}

                      {communePhone || communeEmail ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {communePhone ? (
                            <div className="flex items-start gap-2.5">
                              <span
                                aria-hidden="true"
                                className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-emerald-300 ring-1 ring-white/15"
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
                              <div className="min-w-0">
                                <p className="text-[11px] font-medium text-slate-300">Điện thoại</p>
                                <p className="truncate font-medium text-white">{communePhone}</p>
                              </div>
                            </div>
                          ) : null}

                          {communeEmail ? (
                            <div className="flex items-start gap-2.5">
                              <span
                                aria-hidden="true"
                                className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-sky-300 ring-1 ring-white/15"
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
                              <div className="min-w-0">
                                <p className="text-[11px] font-medium text-slate-300">Email</p>
                                <p className="break-all font-medium text-white">{communeEmail}</p>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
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

                    {/* Captcha ("Mã kiểm tra") */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="captcha_code"
                        className="block text-sm font-medium text-slate-700"
                      >
                        Mã kiểm tra
                      </label>
                      <div className="flex items-stretch gap-2">
                        <div className="min-w-0 flex-1">
                          <Input
                            id="captcha_code"
                            autoComplete="off"
                            spellCheck={false}
                            maxLength={8}
                            placeholder="Mã kiểm tra"
                            className="uppercase"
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
                                <circle cx="5" cy="5" r="1.5" />
                                <circle cx="12" cy="5" r="1.5" />
                                <circle cx="19" cy="5" r="1.5" />
                                <circle cx="5" cy="12" r="1.5" />
                                <circle cx="12" cy="12" r="1.5" />
                                <circle cx="19" cy="12" r="1.5" />
                                <circle cx="5" cy="19" r="1.5" />
                                <circle cx="12" cy="19" r="1.5" />
                                <circle cx="19" cy="19" r="1.5" />
                                <path d="M5 6.5v4M12 6.5v4M6.5 12h4M13.5 19h4" />
                              </svg>
                            }
                            {...register('captcha_code')}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={handleRefreshCaptcha}
                          title="Nhấn để đổi mã kiểm tra"
                          className="flex h-[38px] w-[142px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-[#eef1f5] transition-opacity hover:opacity-90"
                        >
                          {captcha?.image ? (
                            <img
                              src={captcha.image}
                              alt="Mã kiểm tra"
                              className="h-full w-full object-contain select-none"
                              draggable={false}
                            />
                          ) : (
                            <span className="text-xs text-slate-400">Đang tải...</span>
                          )}
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        {errors.captcha_code?.message ? (
                          <p className="text-xs text-red-600">{errors.captcha_code.message}</p>
                        ) : (
                          <span />
                        )}
                        <button
                          type="button"
                          disabled={captchaFetching}
                          onClick={handleRefreshCaptcha}
                          className="cursor-pointer text-xs font-medium text-slate-500 transition-colors hover:text-primary-600 disabled:opacity-50"
                        >
                          {captchaFetching ? 'Đang đổi mã...' : 'Đổi mã kiểm tra'}
                        </button>
                      </div>
                    </div>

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

      {/* Bottom Footer outside the glass box: Version & Developer credit */}
      <footer className="relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-1 border-t border-white/20 pt-3 text-xs text-blue-100/90 sm:flex-row">
        <span>
          Phiên bản <strong className="font-semibold text-white">{APP_VERSION}</strong> —{' '}
          {siteTitle}
        </span>
        {companyName ? <span className="text-blue-100/80">Phát triển bởi {companyName}</span> : null}
      </footer>
    </div>
  )
}
