import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState, type ChangeEvent } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { ApiError } from '../../../lib/apiClient'
import { useAuthStore } from '../../../stores/authStore'
import { usePublicSettings, useUpdateBranding, useUploadLoginBackground } from '../api'

const DEFAULT_BG_URL = '/api/v1/storage/image/default-login-bg.svg'

const brandingSchema = z.object({
  site_title: z.string().trim().min(2, 'Tiêu đề tối thiểu 2 ký tự').max(200),
  site_subtitle: z.string().trim().min(2, 'Phụ đề tối thiểu 2 ký tự').max(200),
  site_description: z.string().trim().max(1000),
  login_bg_mode: z.enum(['fixed', 'custom']),
})

type BrandingFormValues = z.infer<typeof brandingSchema>

export function SettingsPage() {
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.roles.includes('admin') ?? false

  const { data: settings, isPending } = usePublicSettings()
  const updateMutation = useUpdateBranding()
  const uploadMutation = useUploadLoginBackground()

  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const form = useForm<BrandingFormValues>({
    resolver: zodResolver(brandingSchema),
    defaultValues: {
      site_title: '',
      site_subtitle: '',
      site_description: '',
      login_bg_mode: 'fixed',
    },
  })

  useEffect(() => {
    if (!settings) return
    form.reset({
      site_title: settings.site_title,
      site_subtitle: settings.site_subtitle,
      site_description: settings.site_description,
      login_bg_mode: settings.login_bg_mode,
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
    updateMutation.mutate(values, {
      onSuccess: () => setMsg({ type: 'ok', text: 'Lưu cấu hình giao diện thành công.' }),
      onError: (err) =>
        setMsg({
          type: 'err',
          text: err instanceof ApiError ? err.message : 'Lưu cấu hình thất bại.',
        }),
    })
  }

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setMsg(null)
    uploadMutation.mutate(file, {
      onSuccess: () => {
        setMsg({
          type: 'ok',
          text: 'Tải ảnh nền lên storage/image và áp dụng thành công.',
        })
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

  const currentMode = watchedMode ?? settings?.login_bg_mode ?? 'fixed'
  const previewBg =
    currentMode === 'custom' && settings?.login_bg_image
      ? settings.login_bg_image
      : DEFAULT_BG_URL

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Cấu hình giao diện đăng nhập</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Tuỳ chỉnh thông tin hệ thống hiển thị bên trái form đăng nhập và ảnh nền phía sau (lưu
          trong <code>storage/image/</code> và cơ sở dữ liệu).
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
          className="relative mb-4 flex h-52 items-end overflow-hidden rounded-xl border border-slate-200 bg-slate-900 bg-cover bg-center p-5"
          style={{ backgroundImage: `url("${previewBg}")` }}
        >
          <div className="absolute inset-0 bg-slate-950/50" />
          <div className="relative z-10 text-white">
            <p className="text-xs text-blue-100">{watchedSubtitle || settings?.site_subtitle}</p>
            <p className="text-lg font-bold">{watchedTitle || settings?.site_title}</p>
            <p className="mt-0.5 text-xs text-slate-200">
              Chế độ hiện tại:{' '}
              <strong>{currentMode === 'custom' ? 'Ảnh tuỳ chỉnh từ DB' : 'Hình ảnh cố định mặc định'}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-500">
            Hỗ trợ định dạng <strong>JPG, PNG, WebP</strong> (tối đa 5MB). Ảnh tải lên sẽ được lưu
            tại <code>storage/image/</code> và tự động chuyển sang chế độ Ảnh tuỳ chỉnh.
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-700">
            <span>{uploadMutation.isPending ? 'Đang tải ảnh...' : 'Tải ảnh nền mới'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploadMutation.isPending}
              onChange={onFileChange}
              className="hidden"
            />
          </label>
        </div>
      </section>

      {/* Text & Mode Form */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h3 className="mb-4 text-base font-semibold text-slate-900">
          Thông tin hiển thị & Chế độ nền
        </h3>
        {isPending ? (
          <p className="text-sm text-slate-500">Đang tải cấu hình...</p>
        ) : (
          <form onSubmit={form.handleSubmit(onSaveBranding)} className="space-y-4" noValidate>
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

            <Input
              label="Dòng đơn vị / Phụ đề *"
              error={form.formState.errors.site_subtitle?.message}
              {...form.register('site_subtitle')}
            />
            <Input
              label="Tiêu đề chính *"
              error={form.formState.errors.site_title?.message}
              {...form.register('site_title')}
            />
            <div className="space-y-1">
              <label htmlFor="site-desc" className="block text-sm font-medium text-slate-700">
                Mô tả giới thiệu (bên trái form đăng nhập)
              </label>
              <textarea
                id="site-desc"
                rows={3}
                className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 focus:outline-none"
                {...form.register('site_description')}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" loading={updateMutation.isPending}>
                Lưu cấu hình
              </Button>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}
