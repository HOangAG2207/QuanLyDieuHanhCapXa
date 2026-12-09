import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { toast } from '../../../stores/toastStore'
import { usePublicSettings, useUpdateBranding } from '../api'

const brandingSchema = z.object({
  site_title: z.string().trim().min(2, 'Tiêu đề tối thiểu 2 ký tự').max(200),
  site_subtitle: z.string().trim().min(2, 'Phụ đề tối thiểu 2 ký tự').max(200),
  commune_name: z.string().trim().max(200),
  commune_address: z.string().trim().max(300),
  commune_phone: z.string().trim().max(50),
  commune_email: z.string().trim().max(200),
  company_name: z.string().trim().max(200),
  company_hotline: z.string().trim().max(50),
  company_website: z.string().trim().max(200),
})

type BrandingFormValues = z.infer<typeof brandingSchema>

export function SettingsPage() {
  const canUpdateSettings = useAuthStore((s) => s.hasPermission('settings:update'))

  const { data: settings, isPending } = usePublicSettings()
  const updateMutation = useUpdateBranding()

  const form = useForm<BrandingFormValues>({
    resolver: zodResolver(brandingSchema),
    defaultValues: {
      site_title: '',
      site_subtitle: '',
      commune_name: '',
      commune_address: '',
      commune_phone: '',
      commune_email: '',
      company_name: '',
      company_hotline: '',
      company_website: '',
    },
  })

  const preview = useWatch({ control: form.control })

  useEffect(() => {
    if (!settings) return
    form.reset({
      site_title: settings.site_title,
      site_subtitle: settings.site_subtitle,
      commune_name: settings.commune_name,
      commune_address: settings.commune_address,
      commune_phone: settings.commune_phone,
      commune_email: settings.commune_email,
      company_name: settings.company_name,
      company_hotline: settings.company_hotline,
      company_website: settings.company_website,
    })
  }, [settings, form])

  if (!canUpdateSettings) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        Bạn chưa được cấp quyền <strong>Cấu hình giao diện</strong>. Vui lòng liên hệ quản trị hệ
        thống.
      </div>
    )
  }

  const handleReset = () => {
    if (!settings) return
    form.reset({
      site_title: settings.site_title,
      site_subtitle: settings.site_subtitle,
      commune_name: settings.commune_name,
      commune_address: settings.commune_address,
      commune_phone: settings.commune_phone,
      commune_email: settings.commune_email,
      company_name: settings.company_name,
      company_hotline: settings.company_hotline,
      company_website: settings.company_website,
    })
  }

  const onSaveBranding = (values: BrandingFormValues) => {
    updateMutation.mutate(
      {
        ...values,
        login_bg_mode: 'fixed',
        site_description: settings?.site_description ?? '',
      },
      {
        onSuccess: () => toast.success('Lưu cấu hình giao diện thành công.'),
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : 'Lưu cấu hình thất bại.'),
      },
    )
  }

  const isDirty = form.formState.isDirty

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-2xs">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-bold text-slate-900">Cấu hình giao diện đăng nhập</h2>
            <Badge color="red" dot>
              Quản trị hệ thống
            </Badge>
            {isDirty ? (
              <Badge color="amber" dot>
                Chưa lưu thay đổi
              </Badge>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Tuỳ chỉnh tiêu đề, thông tin cơ quan và thông tin hỗ trợ hiển thị trên màn hình đăng
            nhập của hệ thống.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={!isDirty || updateMutation.isPending}
            onClick={handleReset}
          >
            Khôi phục
          </Button>
          <Button
            type="submit"
            form="branding-settings-form"
            loading={updateMutation.isPending}
            disabled={isPending}
          >
            Lưu cấu hình
          </Button>
        </div>
      </div>

      {isPending ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Đang tải cấu hình giao diện...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left column: 3 distinct setting cards */}
          <form
            id="branding-settings-form"
            onSubmit={form.handleSubmit(onSaveBranding)}
            className="space-y-5 xl:col-span-7"
            noValidate
          >
            {/* Card 1: System branding */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="h-5 w-1 rounded-full bg-primary-600" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-bold tracking-wide text-slate-800 uppercase">
                    Thương hiệu &amp; Tiêu đề hệ thống
                  </h3>
                  <p className="text-xs text-slate-500">
                    Hiển thị nổi bật ở phần đầu khung kính trang đăng nhập.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Dòng đơn vị / Phụ đề *"
                  placeholder="VD: Ủy ban nhân dân cấp xã"
                  error={form.formState.errors.site_subtitle?.message}
                  {...form.register('site_subtitle')}
                />
                <Input
                  label="Tiêu đề chính *"
                  placeholder="VD: Hệ thống quản lý điều hành cấp xã"
                  error={form.formState.errors.site_title?.message}
                  {...form.register('site_title')}
                />
              </div>
            </section>

            {/* Card 2: Agency / Commune info */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="h-5 w-1 rounded-full bg-emerald-600" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-bold tracking-wide text-slate-800 uppercase">
                    Thông tin cơ quan / Đơn vị sử dụng
                  </h3>
                  <p className="text-xs text-slate-500">
                    Hiển thị ở cột bên trái của khung kính đăng nhập.
                  </p>
                </div>
              </div>
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Tên cơ quan / Đơn vị"
                    placeholder="VD: UBND Phường Long Xuyên"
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
                        <path d="M3 21h18" />
                        <path d="M5 21V7l7-4 7 4v14" />
                        <path d="M9 21v-6h6v6" />
                      </svg>
                    }
                    {...form.register('commune_name')}
                  />
                  <Input
                    label="Điện thoại liên hệ"
                    placeholder="VD: 0296 385 0000"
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
                    {...form.register('commune_phone')}
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Địa chỉ trụ sở"
                    placeholder="Số nhà, đường, phường/xã..."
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
                        <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                    }
                    {...form.register('commune_address')}
                  />
                  <Input
                    label="Email công vụ"
                    type="email"
                    placeholder="ubnd@xa.gov.vn"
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
                    {...form.register('commune_email')}
                  />
                </div>
              </div>
            </section>

            {/* Card 3: Developer & Support info */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="h-5 w-1 rounded-full bg-indigo-600" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-bold tracking-wide text-slate-800 uppercase">
                    Đơn vị phát triển &amp; Hỗ trợ kỹ thuật
                  </h3>
                  <p className="text-xs text-slate-500">
                    Hiển thị trên thanh hỗ trợ góc trên-phải và chân trang đăng nhập.
                  </p>
                </div>
              </div>
              <div className="space-y-4">
                <Input
                  label="Tên đơn vị phát triển phần mềm"
                  placeholder="VD: Trung tâm Chuyển đổi số An Giang"
                  {...form.register('company_name')}
                />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Hotline hỗ trợ"
                    placeholder="VD: 1900 0000"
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
                        <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                        <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
                      </svg>
                    }
                    {...form.register('company_hotline')}
                  />
                  <Input
                    label="Website"
                    placeholder="https://example.vn"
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
                        <circle cx="12" cy="12" r="10" />
                        <path d="M2 12h20" />
                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                      </svg>
                    }
                    {...form.register('company_website')}
                  />
                </div>
              </div>
            </section>
          </form>

          {/* Right column: Live Login Screen Preview */}
          <aside className="xl:col-span-5">
            <div className="sticky top-6 space-y-4">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-emerald-500" />
                    <h3 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                      Xem trước màn hình đăng nhập
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-400">Cập nhật trực tiếp</span>
                </div>

                {/* Mini Login Screen Simulation */}
                <div className="p-4">
                  <div
                    className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900 bg-cover bg-center p-4 text-white shadow-inner"
                    style={{ backgroundImage: "url('/default-login-bg.svg')" }}
                  >
                    <div className="pointer-events-none absolute inset-0 bg-slate-950/35" />

                    <div className="relative z-10 flex flex-col justify-between gap-4">
                      {/* Top mini bar */}
                      <div className="flex items-center justify-between gap-2">
                        <img
                          src="/aggdxcenter-logo.png"
                          alt="Logo"
                          className="h-6 w-auto rounded bg-white/90 px-1.5 py-0.5 object-contain"
                        />
                        <span className="truncate rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[10px] font-medium backdrop-blur-sm">
                          Hỗ trợ: {preview.company_hotline || '—'}
                        </span>
                      </div>

                      {/* Center frosted glass */}
                      <div className="grid grid-cols-12 gap-2.5 rounded-xl border border-white/20 bg-white/10 p-3 backdrop-blur-md">
                        <div className="col-span-7 flex flex-col justify-between space-y-2">
                          <div>
                            <p className="text-[9px] font-semibold tracking-wider text-sky-200 uppercase">
                              {preview.site_subtitle || 'Phụ đề hệ thống'}
                            </p>
                            <p className="mt-0.5 text-xs leading-snug font-bold text-white">
                              {preview.site_title || 'Tiêu đề chính hệ thống'}
                            </p>
                          </div>
                          <div className="space-y-0.5 border-t border-white/15 pt-2 text-[9px] text-slate-200">
                            <p className="truncate font-semibold text-white">
                              {preview.commune_name || 'Tên cơ quan / đơn vị'}
                            </p>
                            <p className="truncate opacity-85">
                              {preview.commune_address || 'Địa chỉ trụ sở'}
                            </p>
                            <p className="truncate opacity-85">
                              {preview.commune_phone || '—'} • {preview.commune_email || '—'}
                            </p>
                          </div>
                        </div>

                        {/* Mini login box placeholder */}
                        <div className="col-span-5 flex flex-col justify-center gap-1.5 rounded-lg bg-white/95 p-2.5 text-slate-800 shadow-xs">
                          <div className="h-2 w-12 rounded bg-primary-600/80" />
                          <div className="h-4 w-full rounded border border-slate-200 bg-slate-50" />
                          <div className="h-4 w-full rounded border border-slate-200 bg-slate-50" />
                          <div className="h-4 w-full rounded bg-primary-600" />
                        </div>
                      </div>

                      {/* Bottom mini footer */}
                      <div className="flex items-center justify-between gap-2 text-[9px] text-slate-200/90">
                        <span className="truncate">
                          Phát triển bởi <strong>{preview.company_name || '—'}</strong>
                        </span>
                        <span className="shrink-0 opacity-85">
                          {preview.company_website || ''}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs leading-relaxed text-slate-600">
                <p className="font-semibold text-slate-800">Lưu ý hiển thị</p>
                <p className="mt-1">
                  Ảnh nền và logo đơn vị phát triển được cố định trong bộ giao diện chuẩn để đảm bảo
                  tốc độ tải nhanh và đồng nhất nhận diện.
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
