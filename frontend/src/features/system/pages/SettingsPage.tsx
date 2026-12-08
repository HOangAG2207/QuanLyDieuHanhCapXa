import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState, type ChangeEvent } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import {
  usePublicSettings,
  useUpdateBranding,
  useUploadCompanyLogo,
  useUploadLoginBackground,
} from '../api'

const DEFAULT_BG_URL = '/api/v1/storage/image/default-login-bg.svg'
const DEFAULT_LOGO_URL = '/api/v1/storage/company/aggdxcenter-logo.png'

const brandingSchema = z.object({
  site_title: z.string().trim().min(2, 'Tiêu đề tối thiểu 2 ký tự').max(200),
  site_subtitle: z.string().trim().min(2, 'Phụ đề tối thiểu 2 ký tự').max(200),
  login_bg_mode: z.enum(['fixed', 'custom']),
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
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.roles.includes('admin') ?? false

  const { data: settings, isPending } = usePublicSettings()
  const updateMutation = useUpdateBranding()
  const uploadBgMutation = useUploadLoginBackground()
  const uploadLogoMutation = useUploadCompanyLogo()

  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const form = useForm<BrandingFormValues>({
    resolver: zodResolver(brandingSchema),
    defaultValues: {
      site_title: '',
      site_subtitle: '',
      login_bg_mode: 'fixed',
      commune_name: '',
      commune_address: '',
      commune_phone: '',
      commune_email: '',
      company_name: '',
      company_hotline: '',
      company_website: '',
    },
  })

  useEffect(() => {
    if (!settings) return
    form.reset({
      site_title: settings.site_title,
      site_subtitle: settings.site_subtitle,
      login_bg_mode: settings.login_bg_mode,
      commune_name: settings.commune_name,
      commune_address: settings.commune_address,
      commune_phone: settings.commune_phone,
      commune_email: settings.commune_email,
      company_name: settings.company_name,
      company_hotline: settings.company_hotline,
      company_website: settings.company_website,
    })
  }, [settings, form])

  const watchedMode = useWatch({ control: form.control, name: 'login_bg_mode' })
  const watchedTitle = useWatch({ control: form.control, name: 'site_title' })
  const watchedSubtitle = useWatch({ control: form.control, name: 'site_subtitle' })

  if (!isAdmin) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        Chỉ quản trị viên hệ thống (<code>admin</code>) mới có quyền cấu hình giao diện đăng nhập.
      </div>
    )
  }

  const onSaveBranding = (values: BrandingFormValues) => {
    setMsg(null)
    updateMutation.mutate(
      { ...values, site_description: settings?.site_description ?? '' },
      {
        onSuccess: () => setMsg({ type: 'ok', text: 'Lưu cấu hình giao diện thành công.' }),
        onError: (err) =>
          setMsg({
            type: 'err',
            text: err instanceof ApiError ? err.message : 'Lưu cấu hình thất bại.',
          }),
      },
    )
  }

  const onBgFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setMsg(null)
    uploadBgMutation.mutate(file, {
      onSuccess: () => {
        setMsg({ type: 'ok', text: 'Tải ảnh nền lên storage/image và áp dụng thành công.' })
        e.target.value = ''
      },
      onError: (err) => {
        setMsg({
          type: 'err',
          text: err instanceof ApiError ? err.message : 'Tải ảnh nền thất bại.',
        })
        e.target.value = ''
      },
    })
  }

  const onLogoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setMsg(null)
    uploadLogoMutation.mutate(file, {
      onSuccess: () => {
        setMsg({ type: 'ok', text: 'Tải logo công ty lên storage/company thành công.' })
        e.target.value = ''
      },
      onError: (err) => {
        setMsg({
          type: 'err',
          text: err instanceof ApiError ? err.message : 'Tải logo thất bại.',
        })
        e.target.value = ''
      },
    })
  }

  const currentMode = watchedMode ?? settings?.login_bg_mode ?? 'fixed'
  const previewBg =
    currentMode === 'custom' && settings?.login_bg_image
      ? settings.login_bg_image
      : DEFAULT_BG_URL
  const previewLogo = settings?.company_logo || DEFAULT_LOGO_URL

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Cấu hình giao diện đăng nhập</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Tuỳ chỉnh tiêu đề, ảnh nền, thông tin xã/phường và thông tin công ty phát triển phần mềm
          (ảnh lưu trong <code>storage/image/</code>).
        </p>
      </div>

      {msg ? (
        <div
          role="alert"
          className={`rounded-md border px-4 py-3 text-sm ${
            msg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {msg.text}
        </div>
      ) : null}

      {/* Background Preview & Upload */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h3 className="mb-3 text-base font-semibold text-slate-900">Ảnh nền trang đăng nhập</h3>

        <div
          className="relative mb-4 flex h-48 items-end overflow-hidden rounded-xl border border-slate-200 bg-slate-900 bg-cover bg-center p-5"
          style={{ backgroundImage: `url("${previewBg}")` }}
        >
          <div className="absolute inset-0 bg-slate-950/35" />
          <div className="relative z-10 text-white">
            <p className="text-xs text-blue-100">{watchedSubtitle || settings?.site_subtitle}</p>
            <p className="text-lg font-bold">{watchedTitle || settings?.site_title}</p>
            <p className="mt-0.5 text-xs text-slate-200">
              Chế độ hiện tại:{' '}
              <strong>
                {currentMode === 'custom' ? 'Ảnh tuỳ chỉnh từ DB' : 'Hình ảnh cố định mặc định'}
              </strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-500">
            Hỗ trợ <strong>JPG, PNG, WebP</strong> (tối đa 5MB). Lưu tại <code>storage/image/</code>.
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-700">
            <span>{uploadBgMutation.isPending ? 'Đang tải ảnh...' : 'Tải ảnh nền mới'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploadBgMutation.isPending}
              onChange={onBgFileChange}
              className="hidden"
            />
          </label>
        </div>
      </section>

      {/* Company Logo Upload */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h3 className="mb-3 text-base font-semibold text-slate-900">Logo công ty phát triển phần mềm</h3>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs">
              <img
                src={previewLogo}
                alt="Logo công ty"
                className="h-11 w-auto max-w-[280px] object-contain"
              />
            </div>
            <div className="text-xs text-slate-500">
              <p>Hiển thị ở góc trên cùng bên trái trang đăng nhập (ngoài khung kính).</p>
              <p className="mt-0.5">Lưu tại <code>storage/company/</code>. Hỗ trợ PNG, JPG, WebP, SVG (tối đa 5MB).</p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50">
            <span>{uploadLogoMutation.isPending ? 'Đang tải logo...' : 'Tải logo mới'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/svg+xml"
              disabled={uploadLogoMutation.isPending}
              onChange={onLogoFileChange}
              className="hidden"
            />
          </label>
        </div>
      </section>

      {/* Text & Mode Form */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h3 className="mb-4 text-base font-semibold text-slate-900">
          Thông tin hiển thị trên trang đăng nhập
        </h3>
        {isPending ? (
          <p className="text-sm text-slate-500">Đang tải cấu hình...</p>
        ) : (
          <form onSubmit={form.handleSubmit(onSaveBranding)} className="space-y-6" noValidate>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-slate-700">Chế độ ảnh nền</p>
                <div className="flex flex-wrap gap-6">
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                    <input type="radio" value="fixed" {...form.register('login_bg_mode')} />
                    Hình ảnh cố định (mặc định hệ thống)
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                    <input type="radio" value="custom" {...form.register('login_bg_mode')} />
                    Ảnh tuỳ chỉnh (tải lên từ máy)
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Dòng đơn vị / Phụ đề (trên cùng) *"
                  error={form.formState.errors.site_subtitle?.message}
                  {...form.register('site_subtitle')}
                />
                <Input
                  label="Tiêu đề chính (trên cùng) *"
                  error={form.formState.errors.site_title?.message}
                  {...form.register('site_title')}
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-200 pt-5">
              <h4 className="text-sm font-semibold text-slate-800">
                Thông tin xã / phường (trên bên trái khung kính)
              </h4>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input label="Tên đơn vị" {...form.register('commune_name')} />
                <Input label="Điện thoại liên hệ" {...form.register('commune_phone')} />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input label="Địa chỉ trụ sở" {...form.register('commune_address')} />
                <Input label="Email" {...form.register('commune_email')} />
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-200 pt-5">
              <h4 className="text-sm font-semibold text-slate-800">
                Thông tin công ty tạo phần mềm (góc trên cùng bên trái trang đăng nhập)
              </h4>
              <Input label="Tên công ty / Đơn vị phát triển" {...form.register('company_name')} />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input label="Hotline hỗ trợ" {...form.register('company_hotline')} />
                <Input label="Website" {...form.register('company_website')} />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" loading={updateMutation.isPending}>
                Lưu toàn bộ cấu hình
              </Button>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}
